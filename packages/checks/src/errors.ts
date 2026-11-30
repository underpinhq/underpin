/**
 * A failure that is not a finding: a bad config, a bad command line or a missing tool.
 * The CLI prints its message and exits with 2, so CI tells it apart from findings.
 */
export class ChecksError extends Error {
  override name = "ChecksError"
}

export class ConfigError extends ChecksError {
  override name = "ConfigError"
}
