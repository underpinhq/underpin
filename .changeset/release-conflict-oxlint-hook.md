---
"@underpin/config": patch
---

`underpin publish` skips a version when `npm publish` reports it is on npm already. A run that starts right after another run's publish can still plan that version, because `npm view` lags behind the registry for a short while. That run used to fail with `409 Cannot publish over previously staged version`.

The `lefthook-oxlint.json` pre-commit command no longer fails when every staged file sits under oxlint's `ignorePatterns`. It passes `--no-error-on-unmatched-pattern`.
