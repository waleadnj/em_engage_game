import { INTERESTS } from "@/lib/interests";

type Props = { years: number[]; graduationYear?: number | null; interests?: string[]; leaderboardOptIn?: boolean };

/** The optional student details, shared by onboarding and settings. */
export function ProfileFields({ years, graduationYear, interests = [], leaderboardOptIn = false }: Props) {
  // Keeps a saved year that has since dropped off the list.
  const options = graduationYear && !years.includes(graduationYear) ? [graduationYear, ...years] : years;
  return (
    <>
      <fieldset>
        <legend className="font-semibold">What are you curious about? (optional)</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {Object.entries(INTERESTS).map(([key, label]) => (
            <label key={key} className="choice">
              <input type="checkbox" name="interests" value={key} defaultChecked={interests.includes(key)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="graduationYear" className="font-semibold">
          When do you finish high school? (optional)
        </label>
        <select id="graduationYear" name="graduationYear" className="input mt-1.5" defaultValue={graduationYear ?? ""}>
          <option value="">Prefer not to say</option>
          {options.map((year) => (
            <option key={year}>{year}</option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="font-semibold">Weekly leaderboard (optional)</legend>
        <label className="choice mt-3">
          <input type="checkbox" name="leaderboardOptIn" value="yes" defaultChecked={leaderboardOptIn} />
          Let other students see my display name and weekly points
        </label>
      </fieldset>
    </>
  );
}
