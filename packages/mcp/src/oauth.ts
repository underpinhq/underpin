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
