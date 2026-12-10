---
"@underpin/config": patch
---

`quality.yml` pins Bun canary `1.4.5-canary.20261210.1` (revision `fdefac451`) by default, up from `1.4.5-canary.20261209.1`. The new canary fixes [oven-sh/bun#50375](https://github.com/oven-sh/bun/issues/50375): with a type-aware config, `bun lint` was 3–4 times slower at exactly 4 threads. On Slype on a 4-vCPU runner, the default `bun lint` drops from 5.00–7.06 s to 1.43–1.67 s, so a caller no longer needs `--threads=2` to avoid the slowdown.
