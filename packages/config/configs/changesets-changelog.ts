interface Changeset {
  summary: string
  commit?: string
}

interface ChangelogOptions {
  // Omit `repo` in public mirrors to avoid links to private commits.
  repo?: string // GitHub repository in `owner/name` form.
}

interface DependencyRelease {
  name: string
  newVersion: string
}

function getCommitLink(commit: string | undefined, options: ChangelogOptions | null | undefined) {
  if (!commit || !options?.repo) return ""

  return ` ([${commit.slice(0, 7)}](https://github.com/${options.repo}/commit/${commit}))`
}

async function getReleaseLine(
  changeset: Changeset,
  _type?: unknown,
  options?: ChangelogOptions | null,
): Promise<string> {
  const [firstLine = "", ...otherLines] = changeset.summary.split("\n").map(line => line.trimEnd())
  const link = getCommitLink(changeset.commit, options)

  return [`- ${firstLine}${link}`, ...otherLines.map(line => (line ? `  ${line}` : line))].join(
    "\n",
  )
}

async function getDependencyReleaseLine(
  changesets: Changeset[],
  dependenciesUpdated: DependencyRelease[],
): Promise<string> {
  if (!changesets.length || !dependenciesUpdated.length) return ""

  return [
    "- Updated dependencies",
    ...dependenciesUpdated.map(dependency => `  - ${dependency.name}@${dependency.newVersion}`),
  ].join("\n")
}

export default { getReleaseLine, getDependencyReleaseLine }
