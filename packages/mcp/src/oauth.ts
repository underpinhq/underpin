/**
 * The RFC 9728 document that tells a client where to get a token for `resource`. The MCP
 * authorization spec leaves `offline_access` out of `scopes`: a refresh token is between the
 * client and the authorization server, which lists it.
 */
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

/** A 401's `WWW-Authenticate`: where the RFC 9728 document is, and the scope to ask for. */
export function bearerChallenge(options: { metadataUrl: string; scope: string }): string {
  return `Bearer realm="mcp", resource_metadata="${options.metadataUrl}", scope="${options.scope}"`
}
