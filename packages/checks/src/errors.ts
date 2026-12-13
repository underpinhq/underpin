// The CLI exits with 2 for these errors and 1 for findings.
export class ChecksError extends Error {
  override name = "ChecksError"
}

export class ConfigError extends ChecksError {
  override name = "ConfigError"
}
