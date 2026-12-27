#!/usr/bin/env node
"use strict";

// Builds js/data/openings.data.js (Ludus.OpeningsData) from data/openings/{a,b,c,d,e}.tsv, the Lichess
// "chess-openings" dataset (https://github.com/lichess-org/chess-openings, CC0 / public domain; see
// THIRD_PARTY_NOTICES.md), and from data/openings/own.tsv, lines of our own for replies that club players meet often and
// the dataset does not have (same format). Every line (eco, name, pgn) is replayed with js/chess.js; an illegal move fails the build.
//
// What is shipped (read by js/openings.js):
//   families   the distinct names before ":" ("Sicilian Defense")
//   names      one line per dataset line: "<eco>\t<family index>\t<the rest of the name, or empty>"
//   positions  every position on a dataset line (the named ends and the moves leading to them), as
//              Openings.keyHash(Openings.positionKey(fen)), followed by ".<name index in base 36>" when the
//              position has a name; separated by spaces. Keyed by the position, so a transposition finds it.
//   es         Spanish names from data/openings/es.json: families (the family) and parts (each piece after the ":",
//              split at ", "), keyed by the English text. A name without a Spanish one is not listed: it stays English.
//
// And js/data/theory.data.js (Ludus.TheoryData, read by js/theory.js), the moves of those lines, to learn them:
//   moves      one line per name of openings.data.js, in the same order: how many plies it shares with the line before
//              (base 36), a tab, and the rest of its moves
//   featured   the short list of data/openings/theory.json: [family, "w"|"b", [line numbers], 1 when it is what the other side
//              plays]. Its lines are checked with Stockfish by scripts/dev/check-theory-lines.js
//
// And js/data/ideas.data.js (Ludus.IdeasData), the words of data/openings/ideas/*.json (written for this app, not from the
// dataset), every text as [Spanish, English] with its moves in brackets: "<side>:<family>" -> { about, plan: { moves: text },
// why: { moves up to one of the learner: text } }. Every line of theory.json has its plan, or the build fails.
//
// Usage:
//   node scripts/build-openings.js          write the data files
//   node scripts/build-openings.js --check  fail when a committed data file is not what the dataset gives

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data", "openings");
const OUT_FILE = path.join(ROOT, "js", "data", "openings.data.js");
const SPANISH_FILE = path.join(DATA_DIR, "es.json");
const THEORY_FILE = path.join(DATA_DIR, "theory.json");
const THEORY_OUT_FILE = path.join(ROOT, "js", "data", "theory.data.js");
const IDEAS_OUT_FILE = path.join(ROOT, "js", "data", "ideas.data.js");
const FILES = ["a.tsv", "b.tsv", "c.tsv", "d.tsv", "e.tsv", "own.tsv"];

require(path.join(ROOT, "js", "ludus.js"));
const { Chess, sanToMove } = require(path.join(ROOT, "js", "chess.js"));
const Openings = require(path.join(ROOT, "js", "openings.js"));
const ideas = require("./lib/ideas.js");

function readLines() {
  const lines = [];
  FILES.forEach((file) => {
    const text = fs.readFileSync(path.join(DATA_DIR, file), "utf8").replace(/\r/g, "");
    text.split("\n").slice(1).forEach((row, index) => {
      if (!row.trim()) return;
      const [eco, name, pgn] = row.split("\t");
      if (!eco || !name || !pgn) throw new Error(`${file}:${index + 2}: expected "eco<TAB>name<TAB>pgn"`);
      lines.push({ eco, name, pgn, where: `${file}:${index + 2}` });
    });
  });
  return lines;
}

// "Najdorf Variation" -> "Variante Najdorf": only for the people and places listed in es.json ("eponyms").
const SPANISH_NOUNS = {
  Variation: "Variante", Gambit: "Gambito", Countergambit: "Contragambito", Attack: "Ataque", Counterattack: "Contraataque",
  Defense: "Defensa", System: "Sistema", Line: "Línea", Opening: "Apertura", Trap: "Trampa",
};
const EPONYM_PART = new RegExp(`^(.+?)(?:'s)? (${Object.keys(SPANISH_NOUNS).join("|")})( Accepted| Declined)?$`);

function spanishEponymPart(part, eponyms) {
  const match = EPONYM_PART.exec(part);
  if (!match) return "";
  const [, who, noun, end] = match;
  if (!eponyms.has(who) && !who.split("-").every((one) => eponyms.has(one))) return "";
  // Only a gambit is "aceptado" or "declinado".
  if (end && !/gambit$/i.test(noun)) return "";
  return `${SPANISH_NOUNS[noun]} ${who}${end === " Accepted" ? " aceptado" : end === " Declined" ? " declinado" : ""}`;
}

// The Spanish names that the dataset uses. A key of es.json that the dataset does not have is a typo and fails the build.
function buildSpanish(families, rests) {
  const table = JSON.parse(fs.readFileSync(SPANISH_FILE, "utf8"));
  const eponyms = new Set(table.eponyms);
  const parts = Array.from(new Set(rests.flatMap((rest) => (rest ? rest.split(", ") : []))));
  const known = { families: new Set(families), parts: new Set(parts) };
  ["families", "parts"].forEach((kind) => Object.keys(table[kind]).forEach((name) => {
    if (!known[kind].has(name)) throw new Error(`es.json: "${name}" is not in the dataset (${kind})`);
  }));
  const out = { families: {}, parts: {} };
  families.forEach((name) => {
    if (table.families[name]) out.families[name] = table.families[name];
  });
  parts.forEach((part) => {
    const plain = /^with ((?:\.\. )?\S+)$/.exec(part);
    const text = table.parts[part] || (plain ? `con ${plain[1]}` : spanishEponymPart(part, eponyms));
    if (text) out.parts[part] = text;
  });
  return out;
}

function buildData() {
  const lines = readLines();
  const families = [];
  const familyIndex = new Map();
  const names = [];
  // hash -> name index (-1: on a line, no name of its own); and the key behind each hash, to catch a collision.
  const positions = new Map();
  const keyOf = new Map();
  const note = (key, index) => {
    const hash = Openings.keyHash(key);
    const seen = keyOf.get(hash);
    if (seen !== undefined && seen !== key) throw new Error(`hash collision between "${seen}" and "${key}"`);
    keyOf.set(hash, key);
    if (!positions.has(hash) || (positions.get(hash) === -1 && index >= 0)) positions.set(hash, index);
  };
  lines.forEach((line, lineIndex) => {
    const family = Openings.familyOf(line.name);
    if (!familyIndex.has(family)) {
      familyIndex.set(family, families.length);
      families.push(family);
    }
    const rest = line.name.length > family.length ? line.name.slice(family.length).replace(/^\s*:\s*/, "") : "";
    names.push(`${line.eco}\t${familyIndex.get(family)}\t${rest}`);
    const chess = new Chess();
    const sans = sansOf(line);
    sans.forEach((san, i) => {
      const move = sanToMove(san, chess);
      if (!move) throw new Error(`${line.where}: illegal move "${san}" in ${line.pgn}`);
      chess.makeMove(move);
      // The named position is the end of the line; the ones before it are book positions without a name of their own
      // (unless another line names them).
      note(Openings.positionKey(chess.fen()), i === sans.length - 1 ? lineIndex : -1);
    });
  });
  const tokens = [];
  positions.forEach((index, hash) => tokens.push(index >= 0 ? `${hash}.${index.toString(36)}` : hash));
  return {
    v: Openings.DATA_VERSION,
    source: "lichess-org/chess-openings (CC0)",
    lines: lines.length,
    families,
    names: names.join("\n"),
    es: buildSpanish(families, names.map((line) => line.split("\t")[2])),
    positions: tokens.join(" "),
  };
}

const sansOf = (line) => line.pgn.replace(/\d+\.(\.\.)?/g, " ").trim().split(/\s+/);

function buildTheory() {
  const lines = readLines();
  const numberOf = new Map();
  let previous = [];
  const moves = lines.map((line, index) => {
    const sans = sansOf(line);
    numberOf.set(sans.join(" "), index);
    let shared = 0;
    while (shared < sans.length && shared < previous.length && sans[shared] === previous[shared]) shared += 1;
    previous = sans;
    return `${shared.toString(36)}\t${sans.slice(shared).join(" ")}`;
  });
  const families = new Set(lines.map((line) => Openings.familyOf(line.name)));
  const featured = JSON.parse(fs.readFileSync(THEORY_FILE, "utf8")).openings.map((opening) => {
    if (!families.has(opening.family)) throw new Error(`theory.json: "${opening.family}" is not in the dataset`);
    return [opening.family, opening.color, opening.lines.map((text) => {
      if (!numberOf.has(text)) throw new Error(`theory.json: ${opening.family}: "${text}" is not a line of the dataset`);
      return numberOf.get(text);
    })].concat(opening.against ? [1] : []);
  });
  return { v: 1, source: "lichess-org/chess-openings (CC0)", featured, moves: moves.join("\n") };
}

function buildIdeas() {
  const both = (text) => [text.es, text.en];
  const written = new Map();
  ideas.files().forEach((file) => {
    const { data, problems } = ideas.read(file);
    if (problems.length) throw new Error(problems.join("\n"));
    written.set(`${data.color}:${data.family}`, data);
  });
  const openings = {};
  JSON.parse(fs.readFileSync(THEORY_FILE, "utf8")).openings.forEach(({ family, color, lines }) => {
    const key = `${color}:${family}`;
    const data = written.get(key);
    if (!data) throw new Error(`data/openings/ideas has nothing for ${key}`);
    if (data.lines.map((line) => line.moves).join("|") !== lines.join("|")) throw new Error(`${key}: the lines of its ideas are not the ones of theory.json`);
    written.delete(key);
    openings[key] = {
      about: both(data.about),
      plan: Object.fromEntries(data.lines.map((line) => [line.moves, both(line.plan)])),
      why: Object.fromEntries(Object.entries(data.why).map(([moves, text]) => [moves, both(text)])),
    };
  });
  if (written.size) throw new Error(`theory.json does not have ${Array.from(written.keys()).join(", ")}`);
  return { v: 1, openings };
}

function render(name, data, origin) {
  return [
    "// GENERATED by scripts/build-openings.js from data/openings/ - do not edit by hand.",
    origin || "// Opening names: the Lichess chess-openings dataset (CC0, public domain), see THIRD_PARTY_NOTICES.md.",
    "(function (root) {",
    "  \"use strict\";",
    "  root.Ludus = root.Ludus || {};",
    `  root.Ludus.${name} = ${JSON.stringify(data)};`,
    "})(typeof globalThis !== \"undefined\" ? globalThis : this);",
    "",
  ].join("\n");
}

const OUTPUTS = [
  { file: OUT_FILE, body: () => render("OpeningsData", buildData()) },
  { file: THEORY_OUT_FILE, body: () => render("TheoryData", buildTheory()) },
  { file: IDEAS_OUT_FILE, body: () => render("IdeasData", buildIdeas(), "// The ideas behind the opening lines, written for this app.") },
];

if (require.main === module) {
  OUTPUTS.forEach(({ file, body }) => {
    const text = body();
    const name = path.relative(ROOT, file);
    if (!process.argv.includes("--check")) {
      fs.writeFileSync(file, text);
      console.log(`wrote ${name} (${text.length} bytes)`);
    } else if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text) {
      console.error(`${name} is stale: run node scripts/build-openings.js`);
      process.exitCode = 1;
    } else {
      console.log(`${name} is up to date`);
    }
  });
}

module.exports = { OUTPUTS };
