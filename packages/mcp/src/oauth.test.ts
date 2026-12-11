import { describe, expect, it } from "bun:test"
import { bearerChallenge, resourceMetadata } from "~/oauth"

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
