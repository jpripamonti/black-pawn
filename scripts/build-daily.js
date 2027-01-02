#!/usr/bin/env node
"use strict";

// Builds js/data/daily.data.js (Ludus.DailyData), the positions of the daily challenge: mistakes of well-known chess
// players in fast Chess.com games, where several moves were good. Notes: docs/DAILY_DATA.md.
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
["chess", "scoring"].forEach((name) => require(path.join(ROOT, "js", `${name}.js`)));
const Recent = require(path.join(ROOT, "js", "recent.js")); // what makes a mistake worth playing
const { UciEngine } = require(path.join(ROOT, "scripts", "build-classics.js"));

// account -> the name shown and the speeds whose games are used
const FAST = ["blitz", "rapid"];
// For those with few of them: bullet too, always with enough time on the clock.
const ALL = ["blitz", "rapid", "bullet"];
const PLAYERS = {
  nemsko: { name: "Nemsko", speeds: FAST },
  gothamchess: { name: "GothamChess", speeds: FAST },
  reyenigma: { name: "ReyEnigma", speeds: ALL },
  alexandrabotez: { name: "Alexandra Botez", speeds: ALL },
  annacramling: { name: "Anna Cramling", speeds: FAST },
  imrosen: { name: "Eric Rosen", speeds: FAST },
  anna_chess: { name: "Anna Rudolf", speeds: ALL },
  dinabelenkaya: { name: "Dina Belenkaya", speeds: FAST },
  jenshahade: { name: "Jennifer Shahade", speeds: ALL },
  lularobs: { name: "Lula Roberts", speeds: FAST },
  witty_alien: { name: "Witty Alien", speeds: FAST },
  chesswithakeem: { name: "Chess with Akeem", speeds: FAST },
  thechessnerd: { name: "The Chess Nerd", speeds: FAST },
  blitzstream: { name: "Blitzstream", speeds: FAST },
  danielrensch: { name: "Danny Rensch", speeds: ALL },
  agadmator: { name: "agadmator", speeds: ALL },
  samayraina: { name: "Samay Raina", speeds: FAST },
  sardoche: { name: "Sardoche", speeds: FAST },
  hikaru: { name: "Hikaru Nakamura", speeds: FAST },
  magnuscarlsen: { name: "Magnus Carlsen", speeds: FAST },
  pepecuenca: { name: "Pepe Cuenca", speeds: FAST },
  ginger_gm: { name: "GingerGM", speeds: FAST },
  knvb: { name: "Aman Hambleton", speeds: FAST },
  gmkrikor: { name: "Krikor", speeds: FAST },
};
const DEPTH = { scan: 9, check: 12, final: 18 };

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
        const suits = Recent.gameOf(game, account, PLAYERS[account].speeds);
        if (suits) byPlayer[account].push(suits);
      });
    });
    // A fixed shuffle (by the digits of the address), slower games first: every year gets its chance.
    const key = (game) => [...game.url].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 7);
    byPlayer[account].sort((a, b) => (a.speed === "bullet") - (b.speed === "bullet") || key(a) - key(b));
  });
  return byPlayer;
}

// The engine as Ludus.Recent asks for it.
const analyzeWith = (engine) => (fen, depth, multipv) => engine.analyze({ fen, depth, multipv });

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
      const entry = await Recent.searchGame(analyzeWith(engine), game, DEPTH);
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

module.exports = { PLAYERS, built, readSource, spread };

if (require.main === module) {
  main(process.argv.slice(2)).then(() => process.exit(0), (error) => {
    console.error(error.message);
    process.exit(1);
  });
}
