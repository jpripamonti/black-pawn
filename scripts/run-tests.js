// The whole test suite, in one command (`npm test`).
//
// Runs, each in its own child process:
//   1. scripts/smoke-check.js            files, syntax, versions, CSP, deploy list (alone, first: it is quick and says most)
//   2. scripts/chess-regression-check.js the original chess/app regression check
//   3. every scripts/tests/*.test.js     files starting with "_" are helpers
//
// Steps 2 and 3 run side by side, one per processor: none writes in the repository or shares a port. The output of each
// is printed whole when it ends. After the first failure no other step starts, and the failure is printed last.
// Browser-level checks (scripts/e2e/*.js) need Playwright and are not part of this run.

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const root = path.resolve(__dirname, "..");
const TEST_TIMEOUT_MS = 5 * 60 * 1000;

function testFiles() {
  const dir = path.join(__dirname, "tests");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith(".test.js") && !name.startsWith("_"))
    .sort()
    .map((name) => path.join("scripts", "tests", name));
}

const first = path.join("scripts", "smoke-check.js");
const rest = [path.join("scripts", "chess-regression-check.js"), ...testFiles()];
const total = rest.length + 1;
const startedAt = Date.now();
const failures = [];
let done = 0;

const secondsSince = (start) => ((Date.now() - start) / 1000).toFixed(1);

function run(step) {
  return new Promise((resolve) => {
    const start = Date.now();
    const output = [];
    const child = spawn(process.execPath, [step], { cwd: root, stdio: ["ignore", "pipe", "pipe"], timeout: TEST_TIMEOUT_MS });
    child.stdout.on("data", (chunk) => output.push(chunk));
    child.stderr.on("data", (chunk) => output.push(chunk));
    let settled = false;
    const end = (reason) => {
      if (settled) return;
      settled = true;
      const text = Buffer.concat(output).toString("utf8").trimEnd();
      if (reason) {
        failures.push({ step, reason: `${reason}, ${secondsSince(start)}s`, text });
      } else {
        done += 1;
        console.log(`${text ? `\n${text}\n` : ""}ok [${done}/${total}] ${step} (${secondsSince(start)}s)`);
      }
      resolve();
    };
    child.on("error", (error) => end(error.message));
    child.on("close", (code, signal) => end(code === 0 ? "" : signal ? `killed by ${signal}` : `exit code ${code}`));
  });
}

(async () => {
  await run(first);
  const queue = rest.slice();
  const worker = async () => {
    while (queue.length && !failures.length) await run(queue.shift());
  };
  if (!failures.length) await Promise.all(Array.from({ length: Math.min(queue.length, os.availableParallelism()) }, worker));
  if (failures.length) {
    failures.forEach(({ step, reason, text }) => {
      console.error(`\n${text}\nFAILED ${step} (${reason})\nRe-run just this one with: node ${step}`);
    });
    process.exit(1);
  }
  console.log(`\nAll ${total} test steps passed in ${secondsSince(startedAt)}s.`);
})();
