#!/usr/bin/env bun
// The bin entry is a committed file, so a package manager links it at install time even in a
// workspace whose `dist` is not built yet. The checks use Bun's transpiler and resolver, so
// the CLI runs on Bun.
import { run } from "../dist/cli.js"

await run()
