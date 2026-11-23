/**
 * Whether the page runs a development build, where a misuse is worth a loud error. A bundler
 * replaces the read with a constant, and a page with no `process` is a production one.
 */
export function isDevelopment() {
  // oxlint-disable-next-line node/no-process-env
  return typeof process !== "undefined" && process.env.NODE_ENV !== "production"
}
