export interface Finding {
  file: string // Relative to the config file's directory.
  line?: number // Missing for a match in a binary file.
  message: string
  text?: string // The offending source line, when the check has it.
}

export function pluralize(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

/**
 * Formats a finding as `path:line  message`, followed by the source line when known.
 */
export function formatFinding(finding: Finding): string {
  const path = finding.line === undefined ? finding.file : `${finding.file}:${finding.line}`
  const location = `${path}  ${finding.message}`

  if (!finding.text) {
    return location
  }

  const text = finding.text.length > 160 ? `${finding.text.slice(0, 157)}...` : finding.text

  return `${location}\n    ${text}`
}
