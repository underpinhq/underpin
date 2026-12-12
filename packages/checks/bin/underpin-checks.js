#!/usr/bin/env bun
// Commit the entry point so package managers can link it before the first build.
import { run } from "../dist/cli.js"

await run()
