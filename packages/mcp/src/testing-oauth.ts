import assert from "node:assert/strict"
import {
  auth,
  extractWWWAuthenticateParams,
  type OAuthClientProvider,
  type OAuthDiscoveryState,
  type StoredOAuthClientInformation,
  type StoredOAuthTokens,
} from "@modelcontextprotocol/client"

/** Run discovery and registration against local routes. Pass the approved redirect to finish. */
export async function startConnection(
  { resource, issuer }: { resource: string; issuer: string },
  send: (url: string, init?: RequestInit) => Promise<Response>,
  registration?: StoredOAuthClientInformation,
): Promise<{
  target: URL
  finish: (redirect: string) => Promise<StoredOAuthTokens>
  registration: StoredOAuthClientInformation
}> {
  const origin = "https://client.example.test"
  const headers = "authorization, content-type, mcp-protocol-version, mcp-method, mcp-name"
  const preflight = await send(resource, {
    method: "OPTIONS",
    headers: {
      origin,
      "access-control-request-method": "POST",
      "access-control-request-headers": headers,
    },
  })
  assert.ok(preflight.ok, "Handle MCP preflight before checking credentials")
  assert.equal(preflight.headers.get("access-control-allow-origin"), "*")
  assert.match(preflight.headers.get("access-control-allow-methods") ?? "", /\bPOST\b/)
  const allowed = preflight.headers.get("access-control-allow-headers")?.toLowerCase().split(/,\s*/)
  for (const header of headers.split(", ")) assert.ok(allowed?.includes(header), header)
  const challenge = await send(resource, { method: "POST", headers: { origin } })
  assert.equal(challenge.status, 401)
  assert.equal(challenge.headers.get("access-control-allow-origin"), "*")
  const exposed = challenge.headers.get("access-control-expose-headers")?.toLowerCase()
  assert.ok(exposed?.split(/,\s*/).includes("www-authenticate"))
  assert.match(challenge.headers.get("www-authenticate") ?? "", /^Bearer /i)
  const { resourceMetadataUrl, scope } = extractWWWAuthenticateParams(challenge)
  assert.equal(scope, "read")
  assert.equal(resourceMetadataUrl?.origin, new URL(resource).origin)

  let client = registration
  let tokens: StoredOAuthTokens | undefined
  let discovery: OAuthDiscoveryState | undefined
  let verifier = ""
  let target: URL | undefined
  const state = crypto.randomUUID()
  const redirectUrl = "http://127.0.0.1:4141/callback"
  const provider: OAuthClientProvider = {
    redirectUrl,
    clientMetadata: {
      client_name: "Traffic reports",
      redirect_uris: [redirectUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    state: () => state,
    discoveryState: () => discovery,
    saveDiscoveryState(value) {
      discovery = value
    },
    clientInformation: () => client,
    saveClientInformation(value) {
      client = value
    },
    tokens: () => tokens,
    saveTokens(value) {
      tokens = value
    },
    redirectToAuthorization(url) {
      target = url
    },
    saveCodeVerifier(value) {
      verifier = value
    },
    codeVerifier: () => verifier,
  }
  const options = {
    serverUrl: resource,
    resourceMetadataUrl,
    scope,
    fetchFn: async (url: string | URL, init?: RequestInit) => {
      const target = new URL(url)
      assert.ok([new URL(resource).origin, new URL(issuer).origin].includes(target.origin))
      return send(target.href, init)
    },
  }
  assert.equal(await auth(provider, options), "REDIRECT")
  assert.ok(client)
  assert.ok(target)
  assert.equal(target.origin + target.pathname, `${issuer}/oauth2/authorize`)

  async function finish(redirect: string) {
    const callback = new URL(redirect)
    assert.equal(callback.origin + callback.pathname, redirectUrl)
    assert.equal(callback.searchParams.get("state"), state)
    const authorizationCode = callback.searchParams.get("code")
    assert.ok(authorizationCode)
    const iss = callback.searchParams.get("iss") ?? undefined
    assert.equal(await auth(provider, { ...options, authorizationCode, iss }), "AUTHORIZED")
    assert.ok(tokens?.access_token)
    assert.ok(tokens.refresh_token)
    return tokens
  }

  return { target, finish, registration: client }
}
