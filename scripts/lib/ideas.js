// The ideas behind the opening lines: data/openings/ideas/<side>-<opening>.json, one file per opening of theory.json. Read and
// checked here for scripts/build-openings.js, scripts/dev/check-ideas.js and the tests. The format is in docs/ARCHITECTURE.md.
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const IDEAS_DIR = path.join(ROOT, "data", "openings", "ideas");
require(path.join(ROOT, "js", "ludus.js"));
const { Chess, sanToMove } = require(path.join(ROOT, "js", "chess.js"));

const LIMITS = { about: 330, plan: 260, why: 150 };
const LANGS = ["es", "en"];
const SAN = /^(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=[QRBN])?)[+#]?$/;

const marked = (text) => Array.from(text.matchAll(/\[([^\]]*)\]/g), (match) => match[1]);

// One text in both languages; a move inside it goes in square brackets with English letters: "[Nf3]".
function checkText(text, limit, where, problems) {
  const say = (what) => problems.push(`${where}: ${what}`);
  if (!text || Object.keys(text).sort().join() !== "en,es") {
    say("needs exactly es and en");
    return;
  }
  LANGS.forEach((lang) => {
    const value = text[lang];
    if (typeof value !== "string" || !value.trim() || value !== value.trim()) {
      say(`${lang} is empty or has spaces at the ends`);
      return;
    }
    if (value.length > limit) say(`${lang} has ${value.length} characters, the limit is ${limit}`);
    if (!/[.!?]$/.test(value)) say(`${lang} does not end in a full stop`);
    if (/[—–<>*_`]|--/.test(value)) say(`${lang} has a dash or a mark that is not plain text`);
    marked(value).forEach((san) => {
      if (!SAN.test(san)) say(`${lang}: [${san}] is not a move with English letters`);
    });
    const bare = value.replace(/\[[^\]]*\]/g, "").match(/\b[KQRBNDTAC][a-h]?[1-8]?x?[a-h][1-8]\b|\bO-O\b|\b[a-h]x[a-h][1-8]\b/g);
    if (bare) say(`${lang}: ${bare.join(", ")} must go in square brackets with English letters`);
  });
  if (typeof text.es !== "string" || typeof text.en !== "string") return;
  const set = (value) => Array.from(new Set(marked(value))).sort().join(" ");
  if (set(text.es) !== set(text.en)) say(`the moves named in es (${set(text.es)}) and en (${set(text.en)}) differ`);
}

function read(file) {
  const problems = [];
  const name = path.basename(file);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return { data: null, problems: [`${name}: ${error.message}`] };
  }
  const extra = Object.keys(data).filter((key) => !["family", "color", "about", "lines", "why", "sources"].includes(key));
  if (extra.length) problems.push(`${name}: unknown ${extra.join(", ")}`);
  if (!["w", "b"].includes(data.color)) problems.push(`${name}: color must be "w" or "b"`);
  if (!Array.isArray(data.sources) || !data.sources.length || !data.sources.every((url) => /^https?:\/\//.test(url))) problems.push(`${name}: sources must list the pages used`);
  checkText(data.about, LIMITS.about, `${name}: about`, problems);
  const lines = data.lines || [];
  if (!lines.length || lines.length > 6) problems.push(`${name}: 1 to 6 lines`);
  const prefixes = new Set();
  lines.forEach(({ moves, plan }) => {
    checkText(plan, LIMITS.plan, `${name}: plan of "${moves}"`, problems);
    const chess = new Chess();
    const sans = String(moves).split(" ");
    sans.forEach((san, ply) => {
      const move = sanToMove(san, chess);
      if (!move) {
        problems.push(`${name}: illegal ${san} in "${moves}"`);
        return;
      }
      if (chess.turn === data.color) prefixes.add(sans.slice(0, ply + 1).join(" "));
      chess.makeMove(move);
    });
    const explained = sans.filter((san, ply) => data.why && data.why[sans.slice(0, ply + 1).join(" ")]).length;
    if (explained < 3) problems.push(`${name}: "${moves}" explains ${explained} moves, at least 3`);
  });
  // A reason belongs to a move of the learner's side: the moves up to it, as they are in the line.
  Object.entries(data.why || {}).forEach(([moves, text]) => {
    if (!prefixes.has(moves)) problems.push(`${name}: why "${moves}" is not the start of a line up to a move of the learner`);
    checkText(text, LIMITS.why, `${name}: why "${moves}"`, problems);
  });
  return { data, problems };
}

const files = () => fs.readdirSync(IDEAS_DIR).filter((name) => name.endsWith(".json")).sort().map((name) => path.join(IDEAS_DIR, name));

module.exports = { IDEAS_DIR, LIMITS, files, marked, read };
