---
"@underpin/email": minor
---

Add `upsertContact` to the Chute client. It creates or updates a contact by email through Chute's `PUT /v1/workspaces/{workspace}/contacts`, merges its properties and resolves `{ contact, created }`. It records no consent and never changes the contact's status, so use it for contacts who did not sign up, such as buyers tagged with their plan. A refused address throws `ChuteAddressRejectedError`, as `subscribe` does.
