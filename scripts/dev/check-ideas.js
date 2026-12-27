// Checks the files of data/openings/ideas (all, or the ones given): node scripts/dev/check-ideas.js [file…]
// Prints every problem and exits with 1 when there is any.
"use strict";

const path = require("path");
const { files, read } = require("../lib/ideas.js");

const given = process.argv.slice(2);
const list = given.length ? given.map((file) => path.resolve(file)) : files();
const problems = list.flatMap((file) => read(file).problems);
problems.forEach((text) => console.error(text));
console.log(`${list.length} files, ${problems.length} problems`);
process.exitCode = problems.length ? 1 : 0;
