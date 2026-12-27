// Checks with the vendored Stockfish that the lines of data/openings/theory.json (the short list of "Opening theory") do
// not leave the person who learns them worse off, and writes what it found to data/openings/theory-check.json, which
// scripts/tests/theory.test.js holds against the list: a line that was never checked fails the tests.
//
//   node scripts/dev/check-theory-lines.js [--depth 18] [--all]      (not part of `npm test`)
//
// Lines already checked at that depth are kept as they are; --all checks every line again (about a minute and a half).
//
// For every move of the learner's side: `loss`, how much worse it is than the engine's first choice; and for the line,
// `end`, the evaluation where it ends. Both in hundredths of a pawn, from the learner's side.

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
require(path.join(ROOT, "js", "ludus.js"));
const { Chess, sanToMove } = require(path.join(ROOT, "js", "chess.js"));
const LIST = require(path.join(ROOT, "data", "openings", "theory.json"));
const OUT_FILE = path.join(ROOT, "data", "openings", "theory-check.json");

const at = process.argv.indexOf("--depth");
const ENGINE = "Stockfish 18 lite";
const DEPTH = at === -1 ? 18 : Number(process.argv[at + 1]);

const ENGINES = Math.max(1, Math.min(8, os.cpus().length - 2)); // searches at the same time, one thread each

function startEngine() {
  const child = spawn(process.execPath, [path.join(ROOT, "vendor", "stockfish-18-lite-single.js")], { stdio: ["pipe", "pipe", "inherit"] });
  let pending = "";
  let onLine = () => {};
  child.stdout.on("data", (chunk) => {
    const parts = (pending + chunk).split("\n");
    pending = parts.pop();
    parts.forEach((text) => onLine(text.trim()));
  });
  return {
    // The evaluation of a position from the side to move.
    evaluate: (fen) => new Promise((resolve) => {
      let score = 0;
      onLine = (text) => {
        const match = / score (cp|mate) (-?\d+)/.exec(text);
        if (match) score = match[1] === "cp" ? Number(match[2]) : Math.sign(Number(match[2])) * 10000;
        if (text.startsWith("bestmove")) resolve(score);
      };
      child.stdin.write(`ucinewgame\nposition fen ${fen}\ngo depth ${DEPTH}\n`);
    }),
    stop: () => child.kill(),
  };
}

// Every position of a line, with who moved into it.
function positionsOf(text) {
  const chess = new Chess();
  const out = [{ fen: chess.fen(), turn: "w", san: "" }];
  text.split(" ").forEach((san) => {
    chess.makeMove(sanToMove(san, chess));
    out.push({ fen: chess.fen(), turn: chess.turn, san });
  });
  return out;
}

(async () => {
  const before = fs.existsSync(OUT_FILE) ? JSON.parse(fs.readFileSync(OUT_FILE, "utf8")) : {};
  const known = process.argv.includes("--all") || before.engine !== ENGINE || before.depth !== DEPTH ? {} : before.lines;
  const scores = new Map();
  LIST.openings.forEach((opening) => opening.lines.forEach((text) => {
    if (!known[`${opening.color} ${text}`]) positionsOf(text).forEach(({ fen }) => scores.set(fen, null));
  }));
  const queue = Array.from(scores.keys());
  await Promise.all(Array.from({ length: ENGINES }, async () => {
    const engine = startEngine();
    while (queue.length) {
      const fen = queue.shift();
      scores.set(fen, await engine.evaluate(fen));
    }
    engine.stop();
  }));

  const lines = {};
  LIST.openings.forEach((opening) => opening.lines.forEach((text) => {
    const key = `${opening.color} ${text}`;
    if (known[key]) {
      lines[key] = known[key];
      return;
    }
    const positions = positionsOf(text);
    const last = positions[positions.length - 1];
    const end = last.turn === opening.color ? scores.get(last.fen) : -scores.get(last.fen);
    let worst = { loss: 0, san: "" };
    positions.slice(1).forEach(({ fen, turn, san }, i) => {
      const loss = scores.get(positions[i].fen) + scores.get(fen);
      if (turn !== opening.color && loss > worst.loss) worst = { loss, san };
    });
    lines[key] = { end, loss: worst.loss };
    console.log(`${opening.family} (${opening.color})  end ${end}  worst ${worst.loss} ${worst.san}  | ${text}`);
  }));
  fs.writeFileSync(OUT_FILE, `${JSON.stringify({ engine: ENGINE, depth: DEPTH, lines }, null, 1)}\n`);
})();
