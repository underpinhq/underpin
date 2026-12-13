import { timeoutSignal } from "@underpin/utils/helpers"
import { SECOND_MS } from "@underpin/utils/time"
import { parse } from "yaml"
import type { Medium, ReferrerDataset, ReferrerEntry } from "../referrer/referrer.js"

/** Snowplow's referer-parser list (GPL-3.0). */
export const REFERER_PARSER_URL =
  "https://raw.githubusercontent.com/snowplow-referer-parser/referer-parser/master/resources/referers.yml"

/** The attribution and licence notice to keep next to a downloaded copy of the list. */
export const REFERER_PARSER_NOTICE: string = `# Referrer dataset

This dataset is a flattened copy of Snowplow's referer-parser list:
https://github.com/snowplow-referer-parser/referer-parser

The list is based on Matomo's SearchEngines.php and Socials.php, copyright 2012 Matthieu Aubry
(https://matomo.org).

It is distributed under the GNU General Public License, version 3 or later. You can redistribute
it and/or modify it under the terms of that licence. It comes WITHOUT ANY WARRANTY, without even
the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. The full licence is at
https://www.gnu.org/licenses/gpl-3.0.html.
`

const MEDIUMS = new Set<string>(["search", "social", "email", "paid", "chatbot", "unknown"])

type SourceList = Record<string, Record<string, { domains?: unknown[] } | null> | null>

/**
 * Index `referers.yml` by lowercase domain for `createReferrerClassifier`.
 * Later entries override earlier ones so specific media win over the initial "unknown" group.
 * Skips unsupported media and non-string domains.
 */
export function parseReferrerDataset(yamlText: string): ReferrerDataset {
  const sources = (parse(yamlText) ?? {}) as SourceList
  // Map and Object.fromEntries keep `__proto__` as an own property.
  const entries = new Map<string, ReferrerEntry>()

  for (const [medium, sourceEntries] of Object.entries(sources)) {
    if (!MEDIUMS.has(medium)) {
      continue
    }

    for (const [source, entry] of Object.entries(sourceEntries ?? {})) {
      for (const domain of entry?.domains ?? []) {
        if (typeof domain !== "string") {
          continue
        }

        entries.set(domain.toLowerCase(), [source, medium as Medium])
      }
    }
  }

  return Object.fromEntries(entries)
}

/**
 * Download and flatten the YAML list from {@link REFERER_PARSER_URL} or a custom URL.
 * Commit the JSON for consistent results across deploys. Refresh it every few months.
 * The `underpin-referers` command also writes the GPL-3.0 notice beside the file.
 * @example
 * await writeFile("src/data/referers.json", JSON.stringify(await downloadReferrerDataset()))
 */
export async function downloadReferrerDataset(
  url: string = REFERER_PARSER_URL,
): Promise<ReferrerDataset> {
  const response = await fetch(url, { signal: timeoutSignal(30 * SECOND_MS) })
  if (!response.ok) {
    throw new Error(`Downloading ${url} answered ${response.status}`)
  }

  return parseReferrerDataset(await response.text())
}
