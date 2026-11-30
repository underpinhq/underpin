import { afterEach, describe, expect, it } from "bun:test"
import { buildCommentsPattern, findCheck, getConfiguredChecks } from "./checks.js"
import type { ChecksConfig } from "./config.js"
import { ChecksError, ConfigError } from "./errors.js"
import type { Fixture } from "./testing.js"
import { createFixture } from "./testing.js"

let fixture: Fixture | undefined

afterEach(() => {
  fixture?.cleanup()
  fixture = undefined
})

async function runCheck(name: string, config: ChecksConfig, files: Record<string, string>) {
  fixture = createFixture(files)
  const check = findCheck(name, config)

  if (!check) {
    throw new Error(`No check named ${name}`)
  }

  const { findings } = await check.run({ root: fixture.root, config })

  return findings.map(finding => `${finding.file}:${finding.line}`)
}

describe("comments", () => {
  it("should flag issue IDs with the configured prefixes", async () => {
    const findings = await runCheck(
      "comments",
      { comments: { prefixes: ["HS", "ANA"] } },
      {
        "src/billing.ts": '// Retries the charge, see HS-340.\n/* ANA-12 */\nconst plan = "HS-1"\n',
      },
    )

    expect(findings).toEqual(["src/billing.ts:1", "src/billing.ts:2"])
  })

  it("should flag pull request numbers, issue numbers and agent markers", async () => {
    const findings = await runCheck(
      "comments",
      { comments: {} },
      {
        "src/a.ts":
          "// Added in (#45).\n// Tracks issue #12.\n// ponytail: keep\n// Plain comment.\n",
        "infra/deploy.sh": "# Fixes issue #3\n",
      },
    )

    expect(findings).toEqual(["infra/deploy.sh:1", "src/a.ts:1", "src/a.ts:2", "src/a.ts:3"])
  })

  it("should skip an ID inside a longer word", async () => {
    const findings = await runCheck(
      "comments",
      { comments: { prefixes: ["HS"] } },
      { "src/a.ts": "// The THS-12 sensor reading.\n" },
    )

    expect(findings).toEqual([])
  })

  it("should skip excluded paths, global and per check", async () => {
    const findings = await runCheck(
      "comments",
      { exclude: ["**/*.gen.ts"], comments: { prefixes: ["HS"], exclude: ["vendor"] } },
      {
        "src/api.gen.ts": "// HS-1\n",
        "vendor/lib.ts": "// HS-2\n",
        "src/a.ts": "// HS-3\n",
      },
    )

    expect(findings).toEqual(["src/a.ts:1"])
  })
})

describe("intl", () => {
  it("should flag every Intl constructor and toLocale*String call", async () => {
    const findings = await runCheck(
      "intl",
      { intl: { exclude: ["src/lib/format.ts"] } },
      {
        "src/page.tsx":
          'new Intl.NumberFormat("en")\nnew Intl.PluralRules()\ndate.toLocaleDateString()\nformatCount(1)\n',
        "src/lib/format.ts": 'new Intl.NumberFormat("en")\n',
      },
    )

    expect(findings).toEqual(["src/page.tsx:1", "src/page.tsx:2", "src/page.tsx:3"])
  })
})

describe("colors", () => {
  it("should flag hex, oklch, rgb and hsl literals in any case", async () => {
    const findings = await runCheck(
      "colors",
      { colors: {} },
      {
        "src/a.ts":
          'const a = "#FFF"\nconst b = "oklch(1 0 0)"\nconst c = "rgba(0, 0, 0, 0.5)"\nconst d = "HSL(1 2% 3%)"\nconst e = "var(--accent)"\n',
      },
    )

    expect(findings).toEqual(["src/a.ts:1", "src/a.ts:2", "src/a.ts:3", "src/a.ts:4"])
  })

  it("should skip an anchor that only looks like a hex colour", async () => {
    const findings = await runCheck(
      "colors",
      { colors: {} },
      { "src/a.ts": 'const link = "#faces"\nconst id = "#details"\n' },
    )

    expect(findings).toEqual([])
  })
})

describe("hosts", () => {
  it("should flag absolute URLs except allowed lines", async () => {
    const findings = await runCheck(
      "hosts",
      { hosts: { paths: ["src", "index.html"], allow: ["href=", String.raw`\.invalid"`] } },
      {
        "src/a.tsx":
          'fetch("https://cdn.example.com/a.js")\n<a href="https://example.com">Docs</a>\nconst email = "https://site.invalid"\n',
        "index.html": '<script src="https://cdn.example.com/b.js"></script>\n',
      },
    )

    expect(findings).toEqual(["index.html:1", "src/a.tsx:1"])
  })
})

describe("binary files", () => {
  it("should skip binary files by default", async () => {
    const findings = await runCheck(
      "hosts",
      { hosts: { paths: ["assets"] } },
      { "assets/font.bin": "\u0000\u0001 https://example.com/font\n" },
    )

    expect(findings).toEqual([])
  })

  it("should report a binary file without a line when binary is on", async () => {
    fixture = createFixture({ "assets/font.bin": "\u0000\u0001 https://example.com/font\n" })
    const config: ChecksConfig = { hosts: { paths: ["assets"], binary: true } }

    const result = await findCheck("hosts", config)?.run({ root: fixture.root, config })

    expect(result?.findings).toEqual([
      {
        file: "assets/font.bin",
        message: "absolute URL: load nothing from a third-party host (binary file)",
      },
    ])
  })
})

describe("radius", () => {
  it("should flag arbitrary radii and border-radius declarations", async () => {
    const findings = await runCheck(
      "radius",
      { radius: {} },
      {
        "src/a.tsx":
          '"rounded-[3px]"\n"rounded-t-(--radius)"\n"rounded-[calc(var(--u)*4)]"\n"rounded-lg"\nconst style = { borderRadius: 4 }\n',
      },
    )

    expect(findings).toEqual(["src/a.tsx:1", "src/a.tsx:2", "src/a.tsx:5"])
  })
})

describe("custom checks", () => {
  it("should run a custom pattern with its own message", async () => {
    fixture = createFixture({ "src/query.ts": 'const sql = "SELECT count() AS total"\n' })
    const config: ChecksConfig = {
      custom: {
        sql: { pattern: "[)'a-z0-9_] AS [a-z_]", paths: ["src"], message: "use a lowercase `as`" },
      },
    }

    const { findings } = (await findCheck("sql", config)?.run({ root: fixture.root, config })) ?? {
      findings: [],
    }

    expect(findings).toEqual([
      {
        file: "src/query.ts",
        line: 1,
        message: "use a lowercase `as`",
        text: 'const sql = "SELECT count() AS total"',
      },
    ])
  })

  it("should fail with a checks error on an invalid pattern", async () => {
    fixture = createFixture({ "src/a.ts": "x\n" })
    const config: ChecksConfig = {
      custom: { broken: { pattern: "(unclosed", paths: ["src"], message: "x" } },
    }

    expect(findCheck("broken", config)?.run({ root: fixture.root, config })).rejects.toBeInstanceOf(
      ChecksError,
    )
  })

  it("should return undefined for a name no check has", () => {
    expect(findCheck("spelling", {})).toBeUndefined()
  })
})

describe("imports", () => {
  it("should fail with a config error when the config has no entry modules", async () => {
    fixture = createFixture({ "src/index.ts": "" })

    expect(
      findCheck("imports", {})?.run({ root: fixture.root, config: {} }),
    ).rejects.toBeInstanceOf(ConfigError)
  })
})

describe("buildCommentsPattern", () => {
  it("should escape literal markers", () => {
    expect(buildCommentsPattern({ markers: ["todo(agent)"] })).toContain(String.raw`todo\(agent\)`)
  })

  it("should leave out the ID alternative without prefixes", () => {
    expect(buildCommentsPattern({})).not.toContain("-[0-9]+")
  })
})

describe("getConfiguredChecks", () => {
  it("should list the configured built-in checks in order, then custom ones", () => {
    const config: ChecksConfig = {
      imports: { entries: ["src/index.ts"] },
      comments: {},
      custom: { sql: { pattern: "x", paths: ["src"], message: "x" } },
    }

    expect(getConfiguredChecks(config)).toEqual(["comments", "imports", "sql"])
  })

  it("should list nothing for an empty config", () => {
    expect(getConfiguredChecks({})).toEqual([])
  })
})
