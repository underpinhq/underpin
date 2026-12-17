import { describe, expect, it } from "bun:test"
import { bearerChallenge, bearerMetadata, resourceMetadata, withDefaultResource } from "~/oauth"

describe("resourceMetadata", () => {
  it("answers the RFC 9728 document of a resource", async () => {
    const response = resourceMetadata({
      resource: "https://mcp.example.test/mcp",
      issuer: "https://example.test",
      scopes: ["read"],
    })
    expect(await response.json()).toEqual({
      resource: "https://mcp.example.test/mcp",
      authorization_servers: ["https://example.test"],
      scopes_supported: ["read"],
      bearer_methods_supported: ["header"],
    })
  })
})

describe("bearerChallenge", () => {
  it("points a client at the metadata and names the scope", () => {
    const metadataUrl = "https://mcp.example.test/.well-known/oauth-protected-resource/mcp"
    expect(bearerChallenge({ metadataUrl, scope: "read" })).toBe(
      `Bearer realm="mcp", resource_metadata="${metadataUrl}", scope="read"`,
    )
  })
})

describe("withDefaultResource", () => {
  const authorize = "https://app.example.test/api/auth/oauth2/authorize?client_id=one"
  const resource = "https://api.example.test/v1"

  it("adds the resource without losing the client, session or cancellation signal", () => {
    const controller = new AbortController()
    const request = new Request(authorize, {
      headers: { cookie: "session=test" },
      signal: controller.signal,
    })
    const forwarded = withDefaultResource(request, resource)
    const url = new URL(forwarded.url)
    expect(url.searchParams.get("resource")).toBe(resource)
    expect(url.searchParams.get("client_id")).toBe("one")
    expect(forwarded.headers.get("cookie")).toBe("session=test")
    controller.abort()
    expect(forwarded.signal.aborted).toBe(true)
  })

  it("preserves explicit resources, other paths and non-GET requests", () => {
    for (const request of [
      new Request(`${authorize}&resource=https%3A%2F%2Fother.example.test%2Fmcp`),
      new Request(`${authorize}&resource=`),
      new Request("https://app.example.test/api/auth/oauth2/token"),
      new Request(authorize, { method: "POST" }),
    ]) {
      expect(withDefaultResource(request, resource)).toBe(request)
    }
  })
})

describe("bearerMetadata", () => {
  it("keeps refresh discovery and cache headers while dropping proof algorithms and the old length", async () => {
    const metadata = { scopes_supported: ["read", "offline_access"] }
    const source = Response.json(
      { ...metadata, dpop_signing_alg_values_supported: ["ES256"] },
      { headers: { "content-length": "123", "cache-control": "max-age=60" } },
    )
    const response = await bearerMetadata(source)
    expect(await response.json()).toEqual(metadata)
    expect(response.headers.has("content-length")).toBe(false)
    expect(response.headers.get("cache-control")).toBe("max-age=60")
  })

  it("passes provider errors through unchanged", async () => {
    const response = new Response("Service unavailable", { status: 503 })
    expect(await bearerMetadata(response)).toBe(response)
  })
})
