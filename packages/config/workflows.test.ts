import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

interface Step {
  name?: string
  run?: string
}

interface Workflow {
  jobs: Record<string, { steps: Step[] }>
}

const WORKFLOWS = join(import.meta.dir, "../../.github/workflows")

let directory: string

async function getStepScript(file: string, name: string) {
  const workflow = Bun.YAML.parse(await readFile(join(WORKFLOWS, file), "utf8")) as Workflow
  const step = Object.values(workflow.jobs)
    .flatMap(job => job.steps)
    .find(step => step.name === name)

  if (!step?.run) {
    throw new Error(`${file} has no run step named "${name}"`)
  }

  return step.run
}

async function runStep(file: string, name: string, env: Record<string, string>) {
  const script = join(directory, "step.sh")
  const files = { summary: "summary.md", env: "env", output: "output" }
  await writeFile(script, await getStepScript(file, name))
  await Promise.all(Object.values(files).map(path => writeFile(join(directory, path), "")))

  // Match the GitHub Actions runner's Bash flags.
  const child = Bun.spawn(["bash", "--noprofile", "--norc", "-eo", "pipefail", script], {
    cwd: directory,
    env: {
      PATH: Bun.env.PATH,
      GITHUB_STEP_SUMMARY: join(directory, files.summary),
      GITHUB_ENV: join(directory, files.env),
      GITHUB_OUTPUT: join(directory, files.output),
      ...env,
    },
    stdout: "pipe",
    stderr: "pipe",
  })

  const [exitCode, stdout] = await Promise.all([child.exited, new Response(child.stdout).text()])
  const [summary, envFile, output] = await Promise.all(
    [files.summary, files.env, files.output].map(path => readFile(join(directory, path), "utf8")),
  )

  return { exitCode, stdout, summary, env: envFile, output }
}

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "underpin-workflows-"))
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe("quality.yml", () => {
  describe("Run checks", () => {
    it("should run every command after one fails, then fail", async () => {
      const result = await runStep("quality.yml", "Run checks", {
        COMMANDS: "echo first\nfalse\necho after-failure",
      })

      expect(result.exitCode).toBe(1)
      expect(result.stdout).toContain("first")
      expect(result.stdout).toContain("after-failure")
      expect(result.stdout).toContain("::error::Failed: false")
      expect(result.stdout).toContain("1 command(s) failed")
      expect(result.summary).toContain("| `echo first` | passed |")
      expect(result.summary).toContain("| `false` | failed |")
      expect(result.summary).toContain("| `echo after-failure` | passed |")
    })

    it("should pass when every command passes, skipping blank and comment lines", async () => {
      const result = await runStep("quality.yml", "Run checks", {
        COMMANDS: "true\n\n  # a comment\n  echo indented",
      })

      expect(result.exitCode).toBe(0)
      expect(result.stdout).toContain("indented")
      expect(result.summary).not.toContain("comment")
    })

    it("should keep a command from reading the rest of the list", async () => {
      const result = await runStep("quality.yml", "Run checks", {
        COMMANDS: "cat\necho still-runs",
      })

      expect(result.exitCode).toBe(0)
      expect(result.stdout).toContain("still-runs")
    })

    it("should fail a pipeline whose first command fails", async () => {
      const result = await runStep("quality.yml", "Run checks", { COMMANDS: "false | cat" })

      expect(result.exitCode).toBe(1)
    })

    it("should escape a pipe in the summary table", async () => {
      const result = await runStep("quality.yml", "Run checks", { COMMANDS: "echo a | cat" })

      expect(result.summary).toContain("| `echo a \\| cat` | passed |")
    })
  })

  describe("Set environment", () => {
    it("should write each NAME=value line and DATABASE_URL when Postgres runs", async () => {
      const result = await runStep("quality.yml", "Set environment", {
        POSTGRES_IMAGE: "postgres:17-alpine",
        VARIABLES: "# a comment\nGREETING=hello\n\nURL=http://localhost:3000/?a=b",
      })

      expect(result.exitCode).toBe(0)
      expect(result.env).toBe(
        [
          "DATABASE_URL=postgresql://ci:ci@127.0.0.1:5432/ci",
          "GREETING=hello",
          "URL=http://localhost:3000/?a=b",
          "",
        ].join("\n"),
      )
    })

    it("should fail on a line that is not NAME=value", async () => {
      const result = await runStep("quality.yml", "Set environment", {
        VARIABLES: "not a variable",
      })

      expect(result.exitCode).toBe(1)
      expect(result.stdout).toContain("env line is not NAME=value")
    })
  })

  describe("Pick cache key", () => {
    const env = { DEFAULT_REF: "refs/heads/main", PREFIX: "quality-Linux", GITHUB_SHA: "abc" }

    it("should restore and save only the default branch's prefix on a push to it", async () => {
      const result = await runStep("quality.yml", "Pick cache key", {
        ...env,
        GITHUB_EVENT_NAME: "push",
        GITHUB_REF: "refs/heads/main",
      })

      expect(result.output).toBe(
        "key=quality-Linux-main-abc\nrestore<<EOF\nquality-Linux-main-\nEOF\n",
      )
    })

    it("should save a pull request under its own prefix", async () => {
      const result = await runStep("quality.yml", "Pick cache key", {
        ...env,
        GITHUB_EVENT_NAME: "pull_request",
        GITHUB_REF: "refs/pull/1/merge",
      })

      expect(result.output).toBe(
        "key=quality-Linux-pr-abc\nrestore<<EOF\nquality-Linux-main-\nquality-Linux-pr-\nEOF\n",
      )
    })

    it("should treat a push to another branch as a pull request", async () => {
      const result = await runStep("quality.yml", "Pick cache key", {
        ...env,
        GITHUB_EVENT_NAME: "push",
        GITHUB_REF: "refs/heads/feature",
      })

      expect(result.output).toStartWith("key=quality-Linux-pr-abc\n")
    })
  })
})

describe("docker-image.yml", () => {
  describe("Pick cache scope", () => {
    const env = {
      SCOPE: "api",
      CACHE_MODE: "max",
      PULL_REQUEST_CACHE: "read",
      DEFAULT_REF: "refs/heads/main",
    }

    it("should read and write only the default branch's scope on a push to it", async () => {
      const result = await runStep("docker-image.yml", "Pick cache scope", {
        ...env,
        GITHUB_EVENT_NAME: "push",
        GITHUB_REF: "refs/heads/main",
      })

      expect(result.output).toBe(
        "write=type=gha,scope=api,mode=max\nread<<EOF\ntype=gha,scope=api\nEOF\n",
      )
    })

    it("should let a pull request read the cache without writing to it", async () => {
      const result = await runStep("docker-image.yml", "Pick cache scope", {
        ...env,
        GITHUB_EVENT_NAME: "pull_request",
        GITHUB_REF: "refs/pull/1/merge",
      })

      expect(result.output).toBe(
        "write=\nread<<EOF\ntype=gha,scope=api\ntype=gha,scope=api-pr\nEOF\n",
      )
    })

    it("should write a pull request only to the -pr scope when asked", async () => {
      const result = await runStep("docker-image.yml", "Pick cache scope", {
        ...env,
        PULL_REQUEST_CACHE: "write",
        GITHUB_EVENT_NAME: "pull_request",
        GITHUB_REF: "refs/pull/1/merge",
      })

      expect(result.output).toBe(
        "write=type=gha,scope=api-pr,mode=max\nread<<EOF\ntype=gha,scope=api\ntype=gha,scope=api-pr\nEOF\n",
      )
    })

    it("should fail on a pull-request-cache that is not read or write", async () => {
      const result = await runStep("docker-image.yml", "Pick cache scope", {
        ...env,
        PULL_REQUEST_CACHE: "yes",
        GITHUB_EVENT_NAME: "pull_request",
        GITHUB_REF: "refs/pull/1/merge",
      })

      expect(result.exitCode).toBe(1)
      expect(result.output).toBe("")
    })

    it("should name the cache service on every entry when cache-url is set", async () => {
      const result = await runStep("docker-image.yml", "Pick cache scope", {
        ...env,
        CACHE_URL: "https://cache.avrea.com/",
        PULL_REQUEST_CACHE: "write",
        GITHUB_EVENT_NAME: "pull_request",
        GITHUB_REF: "refs/pull/1/merge",
      })
      const gha = "type=gha,url_v2=https://cache.avrea.com/"

      expect(result.output).toBe(
        `write=${gha},scope=api-pr,mode=max\nread<<EOF\n${gha},scope=api\n${gha},scope=api-pr\nEOF\n`,
      )
    })
  })
})

describe("openapi-diff.yml", () => {
  describe("Record the base result", () => {
    it("should record a base that could not generate a spec as missing", async () => {
      const result = await runStep("openapi-diff.yml", "Record the base result", {
        OUTCOME: "failure",
      })

      expect(result.exitCode).toBe(0)
      expect(result.output).toBe("result=missing\n")
      expect(result.stdout).toContain("::warning::")
    })
  })

  describe("Comment and check", () => {
    const table =
      "| Level | Endpoint | Change |\n| --- | --- | --- |\n| Breaking | `GET /key` | removed |"

    // Answers each `gh api` call the step makes and records the comment it sends.
    const gh = `#!/bin/bash
echo "$*" >> "$GH_LOG"
case "$*" in
  *"/labels"*) printf '%s\\n' $GH_LABELS ;;
  *"/comments --jq"*) [ -z "$GH_COMMENT_ID" ] || echo "$GH_COMMENT_ID" ;;
  *"/pulls/"*) echo "$GH_HEAD" ;;
  *) jq -r .body > "$GH_BODY" ;;
esac
`

    async function runReport(env: Record<string, string>) {
      await mkdir(join(directory, "bin"))
      await writeFile(join(directory, "bin/gh"), gh, { mode: 0o755 })
      const result = await runStep("openapi-diff.yml", "Comment and check", {
        PATH: `${join(directory, "bin")}:${Bun.env.PATH}`,
        GH_LOG: join(directory, "gh.log"),
        GH_BODY: join(directory, "body.md"),
        GH_HEAD: "bbbbbbbbbb",
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_REPOSITORY: "owner/repo",
        GITHUB_RUN_ID: "9",
        RESULT: "success",
        BASE: "generated",
        LABEL: "api-breaking",
        PR: "5",
        BASE_SHA: "aaaaaaaaaa",
        HEAD_SHA: "bbbbbbbbbb",
        ...env,
      })
      const [calls, body] = await Promise.all(
        ["gh.log", "body.md"].map(path => readFile(join(directory, path), "utf8").catch(() => "")),
      )

      return { ...result, calls, body }
    }

    it("should post the changes and fail on a breaking change without the label", async () => {
      const result = await runReport({ CHANGES: "2", BREAKING: "1", TABLE: table })

      expect(result.exitCode).toBe(1)
      expect(result.calls).toContain("api repos/owner/repo/issues/5/comments --input -")
      expect(result.body).toStartWith("<!-- underpin-openapi-diff -->\n### OpenAPI changes\n")
      expect(result.body).toContain(
        "2 changes, 1 breaking. The check fails until the pull request has the `api-breaking` label.",
      )
      expect(result.body).toContain(table)
      expect(result.body).toContain("Base `aaaaaaa`, pull request `bbbbbbb`.")
    })

    it("should update the comment and pass when the label accepts the breaking change", async () => {
      const result = await runReport({
        CHANGES: "1",
        BREAKING: "1",
        TABLE: table,
        GH_LABELS: "docs api-breaking",
        GH_COMMENT_ID: "7",
      })

      expect(result.exitCode).toBe(0)
      expect(result.calls).toContain("api -X PATCH repos/owner/repo/issues/comments/7 --input -")
      expect(result.body).toContain("1 change, 1 breaking, accepted with the `api-breaking` label.")
    })

    it("should post nothing when no comment exists and nothing changed", async () => {
      const result = await runReport({ CHANGES: "0", BREAKING: "0", TABLE: "" })

      expect(result.exitCode).toBe(0)
      expect(result.calls).not.toContain("--input")
      expect(result.summary).toBe("No changes to the public API.\n")
    })

    it("should say so and pass when the base could not generate a spec", async () => {
      const result = await runReport({ BASE: "missing", TABLE: "" })

      expect(result.exitCode).toBe(0)
      expect(result.body).toContain("The base commit could not generate a spec")
    })

    it("should leave the comment alone when the pull request has a newer commit", async () => {
      const result = await runReport({
        CHANGES: "2",
        BREAKING: "0",
        TABLE: table,
        GH_COMMENT_ID: "7",
        GH_HEAD: "cccccccccc",
      })

      expect(result.exitCode).toBe(0)
      expect(result.calls).not.toContain("--input")
      expect(result.stdout).toContain("newer commit")
    })
  })
})
