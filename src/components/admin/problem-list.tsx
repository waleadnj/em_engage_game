import type { Problem } from "@/lib/trail-content";

export function ProblemList({ problems }: { problems: Problem[] }) {
  return (
    <div className="mt-4">
      <p>Fix {problems.length === 1 ? "this" : `these ${problems.length} things`} first:</p>
      <ul className="mt-2 grid list-disc gap-1 pl-5">
        {problems.map(({ where, message }) => (
          <li key={where + message}>
            <strong>{where}:</strong> {message}
          </li>
        ))}
      </ul>
    </div>
  );
}
