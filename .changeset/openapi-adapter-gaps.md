---
"@underpin/mcp": minor
---

The OpenAPI adapter refuses a path argument of `.` or `..`, or one that is not a string or a number, before sending a request. `new URL` resolved `.` and `..` to a shorter path, and any other value became an empty segment, so a call could reach an operation the exposure table hides, such as `PATCH /workspaces/{workspace}/` through an update with `id: ".."`.

A query argument holding an object or an array of objects now goes in oRPC's bracket form (`where[0][field]=email`) instead of `[object Object]`.

A tool error lists each validation issue's path and message from oRPC's `data.issues`, so an agent sees which field failed.

`createMcpEndpoint` takes `maxRequestBodySize` in bytes, for tools that take more than the default 64 KB, such as a file import.

The README says how to expose an operation with a field named `action`: rename the field in the operation.
