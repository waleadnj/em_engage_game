import { z } from "zod";

/** The shape of a trail version, shared by the editor, the game and the database. */

export const LIMITS = {
  title: 60,
  description: 200,
  stopName: 18,
  reading: 3000,
  transcript: 10_000,
  question: 200,
  option: 120,
  explanation: 500,
  minStops: 2,
  maxStops: 8,
  maxQuestions: 10,
  minOptions: 2,
  maxOptions: 5,
  minFinishPoints: 10,
  maxFinishPoints: 500,
  maxAnswerPoints: 100,
} as const;

const id = z.uuid();
const text = (max: number) => z.string().max(max);

const question = z.object({
  id,
  text: text(LIMITS.question),
  explanation: text(LIMITS.explanation),
  options: z.array(z.object({ id, text: text(LIMITS.option) })).max(LIMITS.maxOptions),
  correctOptionId: id.nullable(),
});

const stop = z.object({
  id,
  name: text(LIMITS.stopName),
  /** Shown before the question. Blank lines separate paragraphs; lines starting "- " become a list. */
  reading: text(LIMITS.reading),
  videoUrl: text(300),
  transcript: text(LIMITS.transcript),
  /** What the writer has checked about the video. Missing from trails saved before these were asked. */
  captionsChecked: z.boolean().default(false),
  descriptionChecked: z.boolean().default(false),
  /** Each game uses one of these, picked at random. */
  questions: z.array(question).max(LIMITS.maxQuestions),
});

/** Accepts unfinished work. findProblems decides whether a trail is ready to publish. */
export const trailContentSchema = z
  .object({
    title: text(LIMITS.title),
    description: text(LIMITS.description),
    audience: z.enum(["STUDENT", "PARENT"]),
    stageIds: z.array(id).max(20),
    /** Earned once, for reaching the end. */
    finishPoints: z.number().int().min(0).max(LIMITS.maxFinishPoints),
    /** Earned for each correct answer. Replays earn only what beats the best score so far. */
    answerPoints: z.number().int().min(0).max(LIMITS.maxAnswerPoints),
    estimatedMinutes: z.number().int().min(0).max(120),
    stops: z.array(stop).max(LIMITS.maxStops),
  })
  .refine((content) => {
    const ids = content.stops.flatMap((s) => [s.id, ...s.questions.flatMap((q) => [q.id, ...q.options.map((o) => o.id)])]);
    return new Set(ids).size === ids.length;
  }, "Something in this trail is duplicated. Reload the page and try again.");

export type TrailContent = z.infer<typeof trailContentSchema>;
export type TrailStop = TrailContent["stops"][number];
export type TrailQuestion = TrailStop["questions"][number];

export const newQuestion = (): TrailQuestion => ({
  id: crypto.randomUUID(),
  text: "",
  explanation: "",
  options: Array.from({ length: 4 }, () => ({ id: crypto.randomUUID(), text: "" })),
  correctOptionId: null,
});

export const newStop = (): TrailStop => ({
  id: crypto.randomUUID(),
  name: "",
  reading: "",
  videoUrl: "",
  transcript: "",
  captionsChecked: false,
  descriptionChecked: false,
  questions: [newQuestion()],
});

export const newTrail = (): TrailContent => ({
  title: "",
  description: "",
  audience: "STUDENT",
  stageIds: [],
  finishPoints: 50,
  answerPoints: 20,
  estimatedMinutes: 3,
  stops: [newStop(), newStop()],
});

export const mostPoints = (content: Pick<TrailContent, "finishPoints" | "answerPoints" | "stops">) =>
  content.finishPoints + content.answerPoints * content.stops.length;

export type Video = { provider: "YouTube" | "Vimeo"; embedUrl: string };

/** Turns a pasted YouTube or Vimeo link into its privacy-friendly player. YouTube starts with captions showing. Anything else is refused. */
export function parseVideo(link: string): Video | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  const path = url.pathname.split("/").filter(Boolean);

  let youtube: string | null | undefined;
  if (host === "youtu.be") youtube = path[0];
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    youtube = path[0] === "watch" ? url.searchParams.get("v") : ["shorts", "embed", "live"].includes(path[0]!) ? path[1] : null;
  }
  if (youtube && /^[\w-]{11}$/.test(youtube)) {
    return { provider: "YouTube", embedUrl: `https://www.youtube-nocookie.com/embed/${youtube}?rel=0&autoplay=1&cc_load_policy=1` };
  }

  const vimeo = host === "vimeo.com" ? path[0] : host === "player.vimeo.com" ? path[1] : undefined;
  if (vimeo && /^\d+$/.test(vimeo)) {
    // Unlisted videos carry a second code, in the path or as ?h=.
    const hash = url.searchParams.get("h") ?? (host === "vimeo.com" ? path[1] : undefined);
    const extra = hash && /^\w+$/.test(hash) ? `&h=${hash}` : "";
    return { provider: "Vimeo", embedUrl: `https://player.vimeo.com/video/${vimeo}?dnt=1&autoplay=1${extra}` };
  }
  return null;
}

export type Problem = { where: string; message: string };

/** Everything that must be fixed before a trail can be published. */
export function findProblems(content: TrailContent): Problem[] {
  const problems: Problem[] = [];
  const blank = (value: string) => value.trim() === "";
  const add = (where: string, message: string) => problems.push({ where, message });

  if (blank(content.title)) add("Trail details", "Add a title.");
  if (blank(content.description)) add("Trail details", "Add a description.");
  if (content.audience === "STUDENT" && content.stageIds.length === 0) {
    add("Trail details", "Choose at least one enrollment stage.");
  }
  if (content.finishPoints < LIMITS.minFinishPoints) {
    add("Trail details", `Give at least ${LIMITS.minFinishPoints} points for finishing.`);
  }
  if (content.estimatedMinutes < 1) add("Trail details", "Set how many minutes it takes.");
  if (content.stops.length < LIMITS.minStops) add("Stops", `Add at least ${LIMITS.minStops} stops.`);

  content.stops.forEach((s, stopIndex) => {
    const where = `Stop ${stopIndex + 1}${blank(s.name) ? "" : ` (${s.name.trim()})`}`;
    if (blank(s.name)) add(where, "Name the stop.");
    if (!blank(s.videoUrl)) {
      if (!parseVideo(s.videoUrl)) add(where, "Use an https link to a YouTube or Vimeo video.");
      if (blank(s.transcript)) add(where, "Add a transcript, so people who can't hear or play the video can take part.");
      if (!s.captionsChecked) add(where, "Check that the video has accurate captions, then tick the box to say so.");
      if (!s.descriptionChecked) add(where, "Check that the video makes sense without the picture, then tick the box to say so.");
    }
    if (s.questions.length === 0) add(where, "Add a question.");
    s.questions.forEach((q, questionIndex) => {
      const at = s.questions.length > 1 ? `${where}, question ${questionIndex + 1}` : where;
      const answers = q.options.map((o) => o.text.trim().toLowerCase());
      if (blank(q.text)) add(at, "Write the question.");
      if (q.options.length < LIMITS.minOptions) add(at, `Add at least ${LIMITS.minOptions} answers.`);
      if (answers.includes("")) add(at, "Fill in every answer, or remove the empty ones.");
      else if (new Set(answers).size < answers.length) add(at, "Two answers are the same.");
      if (!q.options.some((o) => o.id === q.correctOptionId)) add(at, "Mark the correct answer.");
      if (blank(q.explanation)) add(at, "Add the explanation shown after answering.");
    });
  });
  return problems;
}
