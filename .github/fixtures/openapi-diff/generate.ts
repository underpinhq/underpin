// Run by the `openapi-diff` job in ci.yml, which tests the reusable openapi-diff.yml. It fails
// unless `env` reaches it, and writes the spec to `$OPENAPI_SPEC`. A pull request that edits the
// spec here shows the change in its comment.

const { GREETING, OPENAPI_SPEC } = Bun.env

if (GREETING !== "hello" || !OPENAPI_SPEC) {
  throw new Error("GREETING and OPENAPI_SPEC must reach generate")
}

const spec = {
  openapi: "3.1.0",
  info: { title: "Fixture", version: "1.0.0" },
  paths: {
    "/links": {
      get: {
        operationId: "listLinks",
        responses: { "200": { description: "The links" } },
      },
    },
  },
}

await Bun.write(OPENAPI_SPEC, JSON.stringify(spec, null, 2))
