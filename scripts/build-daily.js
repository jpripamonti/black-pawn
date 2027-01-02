#!/usr/bin/env node
"use strict";

// Builds js/data/daily.data.js (Ludus.DailyData), the positions of the daily challenge: mistakes of well-known chess
// streamers in fast Chess.com games, where several moves were good. Notes: docs/DAILY_DATA.md.
//
//   node scripts/build-daily.js --find DIR [--total N] [--seconds N] [--jobs N]
//        looks for mistakes in the games of DIR (<account>-<year>-<month>.json, the monthly archives of the Chess.com
//        API) and APPENDS them to data/daily/positions.json; then builds. What it has seen is kept in DIR/.seen.json.
//   node scripts/build-daily.js            builds js/data/daily.data.js from data/daily/positions.json
//   node scripts/build-daily.js --check    fails when the built file is out of date
//
// positions.json is append-only and its order is the calendar: entry i is the challenge of day i (js/daily.js). Moving
// or deleting an entry changes the challenge of every later day.

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "data", "daily", "positions.json");
const OUT = path.join(ROOT, "js", "data", "daily.data.js");

require(path.join(ROOT, "js", "ludus.js"));
const { Chess, uciToMove, moveToUci, sanToMove } = require(path.join(ROOT, "js", "chess.js"));
const { UciEngine, winPct, encodeScore, isMate, seeGain } = require(path.join(ROOT, "scripts", "build-classics.js"));

// account -> the name shown and the speeds whose games are used
const PLAYERS = {
  nemsko: { name: "Nemsko", speeds: ["blitz", "rapid"] },
  gothamchess: { name: "GothamChess", speeds: ["blitz", "rapid"] },
  // Few blitz games: bullet too, always with MIN_CLOCK on the clock.
  reyenigma: { name: "ReyEnigma", speeds: ["blitz", "rapid", "bullet"] },
};
const MAX_RATING_GAP = 400;
const FIRST_PLY = 14;
const LAST_PLY = 80;
const MIN_CLOCK = 20; // seconds left after the move: a mistake, not a flag
const WIN_MIN = 35; // win% of the best move: a game still to be decided
const WIN_MAX = 82;
const MIN_LOSS = 14; // win% points the move gave up
const GOOD_WITHIN = 5; // win% points: a move this close to the best one is good too
const GOOD_MIN = 2;
const GOOD_MAX = 5;
const MAX_HANG = 5; // pawns the reply may win outright: a queen or a rook left there teaches little
const DEPTH = { scan: 9, check: 12, final: 18 };
const LINES = 6;
const PV_PLIES = 6;
const VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

const scoreOf = (line) => encodeScore(line.type, line.value);

function readGames(dir) {
  const byPlayer = {};
  Object.keys(PLAYERS).forEach((account) => {
    byPlayer[account] = [];
    fs.readdirSync(dir).filter((name) => new RegExp(`^${account}-\\d{4}-\\d\\d\\.json$`).test(name)).sort().forEach((name) => {
      let games = [];
      try {
        games = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")).games || [];
      } catch (error) {
        console.warn(`${name}: not readable, skipped`);
      }
      games.forEach((game) => {
        if (game.rules !== "chess" || !game.rated || !game.pgn || !PLAYERS[account].speeds.includes(game.time_class)) return;
        const side = game.white.username.toLowerCase() === account ? "w" : "b";
        if (Math.abs(game.white.rating - game.black.rating) > MAX_RATING_GAP) return;
        byPlayer[account].push({ account, side, url: game.url, speed: game.time_class, year: new Date(game.end_time * 1000).getUTCFullYear(), pgn: game.pgn });
      });
    });
    // A fixed shuffle (by the digits of the address), slower games first: every year gets its chance.
    const key = (game) => [...game.url].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 7);
    byPlayer[account].sort((a, b) => (a.speed === "bullet") - (b.speed === "bullet") || key(a) - key(b));
  });
  return byPlayer;
}

function replay(pgn) {
  const body = pgn.split("\n\n").slice(1).join(" ");
  const chess = new Chess();
  const plies = [];
  for (const [, san, clock] of body.matchAll(/\d+\.+\s*(\S+)\s*\{\[%clk ([\d:.]+)\]\}/g)) {
    const move = sanToMove(san, chess);
    if (!move) return [];
    plies.push({ fen: chess.fen(), uci: moveToUci(move), clock: clock.split(":").reduce((sum, part) => sum * 60 + Number(part), 0) });
    chess.makeMove(move);
  }
  return plies;
}

function afterMove(fen, uci) {
  const chess = new Chess(fen);
  chess.makeMove(uciToMove(uci, chess));
  return chess;
}

// Pawns the reply wins on the spot, less what the move itself had just taken.
function hangs(fen, uci, replyUci) {
  const before = new Chess(fen);
  const taken = before.board[uciToMove(uci, before).to];
  const after = afterMove(fen, uci);
  const reply = uciToMove(replyUci, after);
  const victim = after.board[reply.to];
  if (!victim) return 0;
  const end = after.clone();
  end.makeMove(reply);
  return VALUE[victim.toUpperCase()] - seeGain(end, reply.to) - (taken ? VALUE[taken.toUpperCase()] : 0);
}

// The position with its analysis, or null when the move was no mistake or the position does not suit.
async function examine(engine, fen, uci, depth) {
  const lines = await engine.analyze({ fen, depth, multipv: LINES });
  const [reply] = await engine.analyze({ fen: afterMove(fen, uci).fen(), depth, multipv: 1 });
  if (lines.length < GOOD_MIN + 1 || !reply) return null;
  const best = scoreOf(lines[0]);
  const played = -scoreOf(reply);
  const win = winPct(best);
  if (isMate(best) || win < WIN_MIN || win > WIN_MAX || win - winPct(played) < MIN_LOSS) return null;
  if (reply.type === "mate" && Math.abs(reply.value) <= 1) return null;
  const good = lines.filter((line) => win - winPct(scoreOf(line)) <= GOOD_WITHIN);
  if (good.length < GOOD_MIN || good.length > GOOD_MAX || good.some((line) => line.pv[0] === uci)) return null;
  if (hangs(fen, uci, reply.pv[0]) >= MAX_HANG) return null;
  return { fen, uci, score: played, lines: lines.map((line) => [scoreOf(line), line.pv.slice(0, PV_PLIES).join(" ")]) };
}

// The first position of a game that suits, or null.
async function searchGame(engine, game) {
  const plies = replay(game.pgn);
  let before = null;
  for (let i = FIRST_PLY; i < Math.min(plies.length, LAST_PLY); i += 1) {
    const [line] = await engine.analyze({ fen: plies[i].fen, depth: DEPTH.scan, multipv: 1 });
    if (!line) return null;
    const now = scoreOf(line);
    const move = plies[i - 1];
    const mover = i % 2 ? "w" : "b";
    if (before !== null && mover === game.side && move.clock >= MIN_CLOCK && winPct(before) >= WIN_MIN && winPct(before) <= WIN_MAX + 3
      && winPct(before) - winPct(-now) >= MIN_LOSS && await examine(engine, move.fen, move.uci, DEPTH.check)) {
      const found = await examine(engine, move.fen, move.uci, DEPTH.final);
      if (found) return { player: game.account, year: game.year, speed: game.speed, url: game.url, ...found };
    }
    before = now;
  }
  return null;
}

// Nobody twice in a row while there is someone else: each time, whoever has the largest share still to come.
function spread(found, previous) {
  const queues = Object.keys(PLAYERS).map((account) => found.filter((entry) => entry.player === account)).filter((queue) => queue.length);
  const totals = new Map(queues.map((queue) => [queue, queue.length]));
  const out = [];
  let last = previous;
  while (out.length < found.length) {
    const open = queues.filter((queue) => queue.length);
    const others = open.filter((queue) => queue[0].player !== last);
    const next = (others.length ? others : open).sort((a, b) => b.length / totals.get(b) - a.length / totals.get(a) || b.length - a.length)[0];
    last = next[0].player;
    out.push(next.shift());
  }
  return out;
}

function readSource() {
  return fs.existsSync(SOURCE) ? JSON.parse(fs.readFileSync(SOURCE, "utf8")) : [];
}

async function find(dir, { total, seconds, jobs }) {
  const stock = readSource();
  const fens = new Set(stock.map((entry) => entry.fen.split(" ").slice(0, 4).join(" ")));
  const used = new Set(stock.map((entry) => entry.url));
  const seenFile = path.join(dir, ".seen.json");
  const state = fs.existsSync(seenFile) ? JSON.parse(fs.readFileSync(seenFile, "utf8")) : { seen: [], found: [] };
  const seen = new Set(state.seen);
  const found = state.found.filter((entry) => !used.has(entry.url));
  const games = readGames(dir);
  const queues = {};
  Object.keys(games).forEach((account) => {
    queues[account] = games[account].filter((game) => !seen.has(game.url) && !used.has(game.url));
    console.log(`${account}: ${games[account].length} games, ${queues[account].length} to look at`);
  });
  const count = (account) => found.filter((entry) => entry.player === account).length;
  const end = Date.now() + seconds * 1000;
  // The game of whoever has the fewest positions so far.
  const next = () => {
    const open = Object.keys(queues).filter((account) => queues[account].length).sort((a, b) => count(a) - count(b));
    return open.length ? queues[open[0]].shift() : null;
  };
  const save = () => fs.writeFileSync(seenFile, JSON.stringify({ seen: [...seen], found }));
  await Promise.all(Array.from({ length: jobs }, async () => {
    const engine = new UciEngine();
    await engine.init();
    for (let game = next(); game && found.length < total && Date.now() < end; game = next()) {
      const entry = await searchGame(engine, game);
      seen.add(game.url);
      const key = entry && entry.fen.split(" ").slice(0, 4).join(" ");
      if (entry && !fens.has(key)) {
        fens.add(key);
        found.push(entry);
        if (found.length % 25 === 0) {
          save();
          console.log(`${found.length} positions, ${seen.size} games`);
        }
      }
    }
    engine.close();
  }));
  save();
  console.log(Object.keys(queues).map((account) => `${account} ${count(account)}`).join(", "), `of ${seen.size} games`);
  if (found.length < total && Object.values(queues).some((queue) => queue.length)) {
    console.log("Not enough yet: run it again to go on. Nothing was added.");
    return false;
  }
  const list = stock.concat(spread(found, stock.length ? stock[stock.length - 1].player : ""));
  fs.writeFileSync(SOURCE, `[\n${list.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n`);
  return true;
}

function built() {
  const data = {
    v: 1,
    depth: DEPTH.final,
    players: Object.fromEntries(Object.entries(PLAYERS).map(([account, { name }]) => [account, name])),
    positions: readSource().map(({ player, year, speed, fen, uci, score, lines }) => [player, year, speed, fen, uci, score, lines]),
  };
  return `// Generated by scripts/build-daily.js from data/daily/positions.json: do not edit.\n(function (root) {\n  "use strict";\n  root.Ludus = root.Ludus || {};\n  root.Ludus.DailyData = ${JSON.stringify(data)};\n  if (typeof module !== "undefined" && module.exports) module.exports = root.Ludus.DailyData;\n})(typeof globalThis !== "undefined" ? globalThis : this);\n`;
}

async function main(argv) {
  const option = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
  if (argv.includes("--check")) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== built()) throw new Error("js/data/daily.data.js is out of date: run node scripts/build-daily.js");
    console.log("js/data/daily.data.js is up to date");
    return;
  }
  const dir = option("--find", "");
  if (dir && !await find(path.resolve(dir), { total: Number(option("--total", 730)), seconds: Number(option("--seconds", 3600)), jobs: Number(option("--jobs", 6)) })) return;
  fs.writeFileSync(OUT, built());
  console.log(`js/data/daily.data.js: ${readSource().length} positions, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
}

module.exports = { PLAYERS, GOOD_MIN, built, readSource, replay, spread };

if (require.main === module) {
  main(process.argv.slice(2)).then(() => process.exit(0), (error) => {
    console.error(error.message);
    process.exit(1);
  });
}
