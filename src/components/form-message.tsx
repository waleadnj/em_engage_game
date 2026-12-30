/** Always present, so screen readers announce the message when it appears. */
export function FormMessage({ message }: { message?: string | null | undefined }) {
  return (
    <div role="alert">
      {message && <p className="rounded-lg border-2 border-bad bg-surface px-4 py-3 font-medium text-bad">{message}</p>}
    </div>
  );
}
