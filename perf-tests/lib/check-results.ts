//
// The entry point of the performance results: runs the results module's cliMain with the real file
// system, the terminal and the environment, and ends the run with its exit code. The performance
// tests run it with bun, as "bun perf-tests/lib/check-results.ts line ..." to append a results
// line, "... check ..." to check the results against the budgets and "... trim ..." to keep the
// results file within its cap. All the work is in results.ts, which the unit tests cover.
//

import { readFile, writeFile } from "node:fs/promises";
import { cliMain } from "./results";

const exitCode = await cliMain(process.argv.slice(2), {
    readFile: (path: string) => readFile(path, "utf8"),
    writeFile: (path: string, text: string) => writeFile(path, text, "utf8"),
    writeLine: (line: string) => console.log(line),
    env: process.env,
});
process.exit(exitCode);