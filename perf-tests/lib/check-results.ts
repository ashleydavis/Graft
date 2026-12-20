//
// The entry point of the performance results: runs the results module's cliMain with the real file
// system, the terminal and the environment, and ends the run with its exit code. The performance
// tests run it with bun, as "bun perf-tests/lib/check-results.ts line ..." to append a results line
// and "... check ..." to check the results against the budgets. All the work is in results.ts,
// which the unit tests cover.
//

import { readFile } from "node:fs/promises";
import { cliMain } from "./results";

const exitCode = await cliMain(process.argv.slice(2), {
    readFile: (path: string) => readFile(path, "utf8"),
    writeLine: (line: string) => console.log(line),
    env: process.env,
});
process.exit(exitCode);