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
  // Answers the step's `gh api` calls: the labels in GH_LABELS, the head commit, no comment yet.
  const gh = `#!/bin/bash
case "$*" in
  *"/labels"*) echo "$GH_LABELS" ;;
  *"/pulls/"*) echo head ;;
esac
`

  async function runReport(labels: string) {
    await mkdir(join(directory, "bin"))
    await writeFile(join(directory, "bin/gh"), gh, { mode: 0o755 })

    return runStep("openapi-diff.yml", "Comment and check", {
      PATH: `${join(directory, "bin")}:${Bun.env.PATH}`,
      GH_LABELS: labels,
      RESULT: "success",
      BASE: "success",
      CHANGES: "1",
      BREAKING: "1",
      HEAD_SHA: "head",
    })
  }

  it("should fail on a breaking change without the api-breaking label", async () => {
    const result = await runReport("docs")

    expect(result.exitCode).toBe(1)
    expect(result.summary).toStartWith("Breaking changes. The check fails")
  })

  it("should pass on a breaking change with the api-breaking label", async () => {
    const result = await runReport("api-breaking")

    expect(result.exitCode).toBe(0)
    expect(result.summary).toStartWith("Breaking changes, accepted")
  })
})
