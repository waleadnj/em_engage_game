type Fields = Record<string, string | number | boolean | undefined>;

/** Structured logs. Pass internal IDs only: never emails, names, tokens, or request bodies. */
function write(level: "info" | "error", event: string, fields: Fields = {}) {
  console[level](JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));
}

export const log = {
  info: (event: string, fields?: Fields) => write("info", event, fields),
  /** Records the kind of error. Database messages can contain personal data, so they are left out. */
  error: (event: string, error: unknown, fields?: Fields) =>
    write("error", event, {
      ...fields,
      errorName: error instanceof Error ? error.name : "Unknown",
      errorCode: (error as { code?: string } | null)?.code,
    }),
};
