/** Omit `offline_access` from RFC 9728 resource scopes. The authorization server lists it. */
export function resourceMetadata(options: {
  resource: string
  issuer: string
  scopes: string[]
}): Response {
  const { resource, issuer, scopes } = options
  return Response.json({
    resource,
    authorization_servers: [issuer],
    scopes_supported: scopes,
    bearer_methods_supported: ["header"],
  })
}

/** Use as the `WWW-Authenticate` header on a 401 response. */
export function bearerChallenge(options: { metadataUrl: string; scope: string }): string {
  return `Bearer realm="mcp", resource_metadata="${options.metadataUrl}", scope="${options.scope}"`
}

/** Mount CORS before authentication on the MCP route so browsers can read a 401. */
export const mcpCors: { origin: string; exposeHeaders: string[] } = {
  origin: "*",
  exposeHeaders: ["WWW-Authenticate"],
}

/** Pass a configured resource URL. Without one Better Auth issues an opaque token. */
export function withDefaultResource(request: Request, resource: string): Request {
  if (request.method !== "GET") return request
  const url = new URL(request.url)
  if (url.pathname !== "/api/auth/oauth2/authorize" || url.searchParams.has("resource")) {
    return request
  }
  url.searchParams.set("resource", resource)
  return new Request(url.href, request)
}

/** A bearer-only server cannot accept tokens bound to a proof of possession. */
export async function bearerMetadata(response: Response): Promise<Response> {
  if (!response.ok) return response
  const metadata = (await response.json()) as Record<string, unknown>
  delete metadata.dpop_signing_alg_values_supported
  const headers = new Headers(response.headers)
  headers.delete("content-length")
  return Response.json(metadata, { status: response.status, headers })
}
