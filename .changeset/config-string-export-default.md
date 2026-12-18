---
"@underpin/config": patch
---

`underpin prepare-package` turns an export written as one path, such as `"./button": "./src/button.tsx"`, into `{ types, default }` instead of `{ types, import }`, so `require` reaches it too.
