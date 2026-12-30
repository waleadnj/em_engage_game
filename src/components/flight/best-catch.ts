/** The most fish caught on one run of a trail, kept in this browser only. Returns true for a new best. */
export function recordCatch(slug: string, caught: number): { best: number; isNew: boolean } {
  const key = `best-catch:${slug}`;
  try {
    const best = Number(localStorage.getItem(key)) || 0;
    if (caught <= best) return { best, isNew: false };
    localStorage.setItem(key, String(caught));
    return { best: caught, isNew: true };
  } catch {
    return { best: caught, isNew: false };
  }
}
