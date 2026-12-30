/** Checks settings when the server starts, so a mistake is caught before anyone visits. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./instrumentation-node");
}
