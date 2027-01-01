/** Sample content for development. General college knowledge only: no facts about any institution. */

import { randomUUID } from "node:crypto";
import type { BadgeCriteria, BadgeIconName } from "@/lib/badge-rules";
import type { TrailContent, TrailStop } from "@/lib/trail-content";

type Question = { text: string; correct: string; wrong: [string, string, string]; explanation: string };

export const questions: Record<string, Question[]> = {
  "Academic life": [
    {
      text: "On the first day of class you get a syllabus. What is it?",
      correct: "A guide to the course: topics, due dates and grading",
      wrong: ["A list of everyone enrolled in the course", "A receipt for the course textbook", "A practice version of the final exam"],
      explanation: "The syllabus is the plan for the whole course. Checking it first answers most questions about deadlines and grades.",
    },
    {
      text: "Your professor mentions office hours. What are they for?",
      correct: "Dropping in to ask questions or talk about the course",
      wrong: ["Paying a fee for private tutoring", "Working a shift in the department office", "Making up a class you missed"],
      explanation: "Office hours are set aside for students. You don't need to be struggling to go, and they're a good way to get to know faculty.",
    },
    {
      text: "What does it mean to declare a major?",
      correct: "Officially choosing your main field of study",
      wrong: ["Graduating with top grades", "Becoming a student club president", "Taking the hardest class on offer"],
      explanation: "Your major is the subject you study in the most depth. Many colleges let you explore before you decide.",
    },
    {
      text: "Two courses you want meet at the same time. Who is the best person to help you plan around it?",
      correct: "Your academic advisor",
      wrong: ["Your roommate's advisor", "The campus bookstore", "The dining hall manager"],
      explanation: "Academic advisors help you choose courses, stay on track and adjust the plan when something doesn't fit.",
    },
    {
      text: "What is a prerequisite?",
      correct: "A course you need to finish before taking another one",
      wrong: ["A course that has no exams", "A course only seniors can take", "A course you can take for free"],
      explanation: "Prerequisites make sure you have the background you need. Spotting them early makes planning much easier.",
    },
  ],
  "Campus life": [
    {
      text: "What does an RA, or resident assistant, usually do?",
      correct: "Supports students living in a residence hall",
      wrong: ["Grades papers for a professor", "Repairs computers in the library", "Books travel for sports teams"],
      explanation: "RAs are usually students themselves. They answer questions, plan events and help when something goes wrong.",
    },
    {
      text: "What is the main purpose of new student orientation?",
      correct: "Helping you learn your way around and meet people",
      wrong: ["Deciding whether you are admitted", "Choosing your graduation gown", "Testing your physical fitness"],
      explanation: "Orientation introduces you to the campus, the services and other new students before classes begin.",
    },
    {
      text: "You want to start a club that doesn't exist yet. What is usually the first step?",
      correct: "Ask the student activities office how to register it",
      wrong: ["Wait until your final year", "Get permission from every professor", "Change your major to match it"],
      explanation: "Most campuses have an office that helps students start organizations, often with only a few interested members.",
    },
    {
      text: "What makes intramural sports different from varsity sports?",
      correct: "They're casual games between students at the same college",
      wrong: ["They're only for professional athletes", "They're played entirely online", "They require an athletic scholarship"],
      explanation: "Intramurals are about playing for fun. Beginners are usually welcome.",
    },
    {
      text: "A commuter student is someone who does what?",
      correct: "Lives off campus and travels in for classes",
      wrong: ["Takes every class overseas", "Works for the campus shuttle", "Switches colleges every year"],
      explanation: "Many students commute, and campuses often have lounges, lockers and events with them in mind.",
    },
  ],
  "Future and careers": [
    {
      text: "What is an internship?",
      correct: "Supervised work experience in a field you're exploring",
      wrong: ["A type of student housing", "A final exam taken at home", "A loan for textbooks"],
      explanation: "Internships let you try a field before committing to it. Some are paid and some earn college credit.",
    },
    {
      text: "When can you start using a college career center?",
      correct: "Often as early as your first year",
      wrong: ["Only after you graduate", "Only once you have a job offer", "Only if you study business"],
      explanation: "Career centers can help you explore interests, write a first resume and find opportunities long before graduation.",
    },
    {
      text: "What does studying abroad usually involve?",
      correct: "Taking courses in another country for part of your degree",
      wrong: ["Moving to another country for good", "Watching travel films for credit", "Teaching your home language online"],
      explanation: "Programs can last from a couple of weeks to a full year, and many count toward your degree.",
    },
    {
      text: "Why do students often do research with a professor?",
      correct: "To explore a question and build real skills",
      wrong: ["To skip their other classes", "To avoid writing papers", "To choose their own grades"],
      explanation: "Research happens in every field, from history to biology. Asking a professor about their work is a good way in.",
    },
    {
      text: "What is networking, in career terms?",
      correct: "Building relationships with people who can share advice",
      wrong: ["Setting up Wi-Fi in an office", "Applying to every job you see", "Posting your grades online"],
      explanation: "It can be as simple as asking someone how they got into their job. Classmates, faculty and alumni all count.",
    },
  ],
  "Getting in": [
    {
      text: "What is a personal essay on a college application for?",
      correct: "Showing who you are in your own words",
      wrong: ["Listing every grade you've earned", "Proving you've read enough books", "Explaining why other colleges are worse"],
      explanation: "Grades show what you've done. An essay lets readers hear your voice and learn what matters to you.",
    },
    {
      text: "Who usually writes a letter of recommendation?",
      correct: "A teacher or counselor who knows you well",
      wrong: ["A parent or guardian", "A friend at the college", "You, signed with a teacher's name"],
      explanation: "Choose someone who can give real examples of your work. Ask politely, and give them plenty of time.",
    },
    {
      text: "What is a transcript?",
      correct: "An official record of your courses and grades",
      wrong: ["A recording of your interview", "A copy of your essay", "A list of colleges you like"],
      explanation: "Your high school sends it for you. Ask your counseling office how and when to request one.",
    },
    {
      text: "What does rolling admission mean?",
      correct: "Applications are reviewed as they arrive",
      wrong: ["Everyone who applies is admitted", "You must apply in person", "Decisions all come out on one day"],
      explanation: "Applying earlier can mean hearing back earlier. Each college sets its own dates, so check them.",
    },
    {
      text: "What is the best reason to visit a campus?",
      correct: "Finding out whether it feels right for you",
      wrong: ["Getting extra points on your application", "Meeting the president", "Choosing your parking space"],
      explanation: "Walk around, sit in on something, and ask students what they'd change. Virtual visits help too.",
    },
  ],
  "Paying for college": [
    {
      text: "What is the difference between the sticker price and the net price?",
      correct: "Net price is what's left after grants and scholarships",
      wrong: ["Net price includes only textbooks", "Sticker price is for online classes", "They always mean the same thing"],
      explanation: "Many students pay less than the published price. Compare net prices when you compare colleges.",
    },
    {
      text: "Which kind of money do you usually have to pay back?",
      correct: "A loan",
      wrong: ["A grant", "A scholarship", "Work-study pay"],
      explanation: "Loans are borrowed, usually with interest. Grants and scholarships generally aren't paid back.",
    },
    {
      text: "What is work-study?",
      correct: "A part-time job offered as part of financial aid",
      wrong: ["Studying while you eat lunch", "A class about finding jobs", "Homework you get paid to do"],
      explanation: "Federal work-study gives eligible students part-time jobs, often on campus and around class times.",
    },
    {
      text: "When should you look for scholarships?",
      correct: "Early, and again every year",
      wrong: ["Only after you graduate", "Only if you play a sport", "Never, they find you"],
      explanation: "There are scholarships for all kinds of interests, and many go to students already in college.",
    },
    {
      text: "Someone promises you a scholarship if you pay a fee first. What should you do?",
      correct: "Be careful. It may be a scam",
      wrong: ["Pay quickly before it's gone", "Send your bank password", "Tell your friends to pay too"],
      explanation: "You shouldn't have to pay to get a scholarship. Ask a counselor or a financial aid office if you're unsure.",
    },
  ],
  Family: [
    {
      text: "What is the FAFSA?",
      correct: "A free form used to apply for federal student aid",
      wrong: ["A test required for college entry", "A private loan company", "A type of college savings account"],
      explanation: "FAFSA stands for Free Application for Federal Student Aid. Many states and colleges also use it for their own aid.",
    },
    {
      text: "How does a grant differ from a loan?",
      correct: "A grant usually doesn't have to be repaid",
      wrong: ["A grant always has higher interest", "A grant is only for graduate students", "A grant must be repaid within a year"],
      explanation: "Grants and scholarships are generally gift aid. Loans must be repaid, usually with interest.",
    },
    {
      text: "What does a college's net price describe?",
      correct: "The estimated cost after grants and scholarships",
      wrong: ["The cost of internet access", "The price before any aid", "The cost of a single course"],
      explanation: "Net price is often more useful than the published price when comparing colleges. Many colleges offer a calculator.",
    },
    {
      text: "Your student is having a hard week. Which response tends to help them grow?",
      correct: "Listen, then ask which campus resource they might try",
      wrong: ["Call their professors for them", "Tell them to change colleges", "Ask their roommate to report back"],
      explanation: "Listening and pointing toward support helps students build confidence in solving problems themselves.",
    },
    {
      text: "In college, who generally controls access to a student's education records?",
      correct: "The student",
      wrong: ["Whoever pays the bill", "The student's high school", "The student's roommate"],
      explanation: "Under the federal law FERPA, these rights generally pass to the student in college. There are some exceptions, and students can give written consent to share.",
    },
  ],
};

type StopSample = { name: string; reading?: string; from: keyof typeof questions; pick: number[] };

const trail = (stops: StopSample[]): TrailStop[] =>
  stops.map(({ name, reading = "", from, pick }) => ({
    id: randomUUID(),
    name,
    reading,
    videoUrl: "",
    transcript: "",
    captionsChecked: false,
    descriptionChecked: false,
    questions: pick.map((index) => {
      const { text, correct, wrong, explanation } = questions[from]![index]!;
      const answer = { id: randomUUID(), text: correct };
      return {
        id: randomUUID(),
        text,
        explanation,
        options: [answer, ...wrong.map((option) => ({ id: randomUUID(), text: option }))],
        correctOptionId: answer.id,
      };
    }),
  }));

/** Student trails are open to every stage. */
export const missions: { slug: string; content: Omit<TrailContent, "stageIds"> }[] = [
  {
    slug: "college-know-how",
    content: {
      title: "The College Know-How Trail",
      description: "Five stops, five questions. Find out how college works before you get there.",
      audience: "STUDENT",
      finishPoints: 50,
      answerPoints: 20,
      estimatedMinutes: 3,
      stops: trail([
        {
          name: "Library",
          reading:
            "The first week of a course sets up everything that follows. Two things are worth knowing on day one.\n\n- The syllabus lists the topics, due dates and how grades work.\n- Office hours are times when professors are free to talk with students.\n\nNeither is a test. Both are there to help you.",
          from: "Academic life",
          pick: [0, 1],
        },
        { name: "Lecture hall", from: "Academic life", pick: [2, 3, 4] },
        { name: "The quad", from: "Campus life", pick: [0, 1, 2] },
        { name: "Studio", from: "Future and careers", pick: [0, 1, 2, 3, 4] },
        { name: "Stadium", from: "Campus life", pick: [3, 4] },
      ]),
    },
  },
  {
    slug: "family-know-how",
    content: {
      title: "The Family Know-How Trail",
      description: "Five stops on aid, support and what changes when your student starts college.",
      audience: "PARENT",
      finishPoints: 50,
      answerPoints: 20,
      estimatedMinutes: 3,
      stops: trail(
        ["Library", "Lecture hall", "The quad", "Studio", "Stadium"].map((name, index) => ({ name, from: "Family", pick: [index] })),
      ),
    },
  },
];

/** More student trails for trying out the site. Tests of the rules leave them out. */
export const moreMissions: typeof missions = [
  {
    slug: "getting-in",
    content: {
      title: "The Getting In Trail",
      description: "What applying to college really involves, one step at a time.",
      audience: "STUDENT",
      finishPoints: 50,
      answerPoints: 20,
      estimatedMinutes: 3,
      stops: trail(["Mailbox", "Classroom", "Front office", "Calendar", "Campus gate"].map((name, index) => ({ name, from: "Getting in", pick: [index] }))),
    },
  },
  {
    slug: "money-matters",
    content: {
      title: "The Money Matters Trail",
      description: "Grants, loans and scholarships, without the confusing parts.",
      audience: "STUDENT",
      finishPoints: 50,
      answerPoints: 20,
      estimatedMinutes: 3,
      stops: trail(["Bookstore", "Bank", "Job fair", "Aid office", "Bridge"].map((name, index) => ({ name, from: "Paying for college", pick: [index] }))),
    },
  },
];

/** These suit about ten trails worth 150 points each. */
export const levels = [
  { name: "Newcomer", minimumPoints: 0 },
  { name: "Explorer", minimumPoints: 100 },
  { name: "Campus Insider", minimumPoints: 400 },
  { name: "Trailblazer", minimumPoints: 800 },
  { name: "Quest Legend", minimumPoints: 1300 },
];

export const badges: { name: string; description: string; icon: BadgeIconName; criteria: BadgeCriteria }[] = [
  {
    name: "First Steps",
    description: "Finish your first trail.",
    icon: "feather",
    criteria: { type: "missions_completed", count: 1 },
  },
  {
    name: "Trivia Champion",
    description: "Score at least 80% on any trail. Replays count.",
    icon: "trophy",
    criteria: { type: "quiz_score", minPercent: 80 },
  },
  {
    name: "Campus Explorer",
    description: "Find every place on the Galloway campus map.",
    icon: "compass",
    criteria: { type: "map_explored", mapId: "galloway" },
  },
  {
    name: "Sharp Eye",
    description: "Solve 5 campus clues.",
    icon: "pin",
    criteria: { type: "clues_solved", count: 5 },
  },
];
