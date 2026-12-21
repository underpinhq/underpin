---
"@underpin/mcp": patch
---

A `BAD_REQUEST` that an operation returns no longer ends with "`<action>` requires `<fields>`." The tool sends the call only after every required field arrived, so that error is about a value or a rule, and the line pointed the model at fields it had already sent. The tool's own refusals for an unknown action, a missing field or an unknown field still name the required fields.
