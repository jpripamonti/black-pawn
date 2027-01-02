// The daily challenge: Ludus.Daily (js/daily.js) over js/data/daily.data.js, which scripts/build-daily.js writes from
// data/daily/positions.json: mistakes of well-known players where several moves were good.
"use strict";

const assert = require("assert");
const path = require("path");
const { spawnSync } = require("child_process");

const repoRoot = path.resolve(__dirname, "..", "..");
["ludus", "chess", "scoring", "classics", "daily", "recent"].forEach((name) => require(path.join(repoRoot, "js", `${name}.js`)));
const { PLAYERS, readSource, spread } = require(path.join(repoRoot, "scripts", "build-daily.js"));
const { Daily, Classics, Scoring, Recent } = globalThis.Ludus;
const { Chess, uciToMove } = globalThis.Ludus.chess;

const DAY = 86400000;
const keyOf = (n) => new Date(Date.UTC(2027, 0, 1) + n * DAY).toISOString().slice(0, 10);
const legal = (fen, uci) => {
  const chess = new Chess(fen);
  const move = uciToMove(uci, chess);
  return Boolean(move) && chess.generateMoves().some((other) => other.from === move.from && other.to === move.to);
};

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("nothing is there before load()", () => {
  assert.strictEqual(Daily.count(), 0);
  assert.strictEqual(Daily.position("2027-01-02"), null);
});

test("the built file is the one of data/daily/positions.json", () => {
  const check = spawnSync(process.execPath, [path.join(repoRoot, "scripts", "build-daily.js"), "--check"], { encoding: "utf8" });
  assert.strictEqual(check.status, 0, check.stderr);
});

test("the list is the calendar: a position a day, none twice until it has been used up", async () => {
  await Daily.load();
  const list = readSource();
  assert.strictEqual(Daily.count(), list.length);
  assert.ok(list.length >= 365, "at least a year without repeating");
  assert.strictEqual(new Set(list.map((entry) => entry.fen)).size, list.length);
  assert.strictEqual(new Set(list.map((entry) => entry.url)).size, list.length, "one position of each game");
  [0, 1, 59, 364, list.length - 1].forEach((n) => assert.strictEqual(Daily.position(keyOf(n)).fen, list[n].fen));
  assert.strictEqual(Daily.position(keyOf(list.length)).fen, list[0].fen);
  assert.strictEqual(Daily.position(keyOf(-1)).fen, list[list.length - 1].fen, "a clock that is behind has a challenge too");
  ["", "hello", null, undefined].forEach((key) => assert.strictEqual(Daily.position(key), null));
});

test("every position: a real mistake, more than one good move, and the opponent is not named", async () => {
  await Daily.load();
  for (let n = 0; n < Daily.count(); n += 1) {
    const position = Daily.position(keyOf(n));
    const { lines } = position.reference;
    const moves = lines.map((line) => line.uci);
    const win = (score) => Scoring.winPercent(score);
    moves.concat(position.gameMoveUci).forEach((uci) => assert.ok(legal(position.fen, uci), `${position.fen} ${uci}`));
    assert.strictEqual(new Set(moves).size, moves.length);
    lines.forEach((line, i) => assert.ok(!i || line.score <= lines[i - 1].score, position.fen));
    assert.ok(lines.filter((line) => win(lines[0].score) - win(line.score) <= 5.01).length >= Recent.GOOD_MIN, position.fen);
    assert.ok(win(lines[0].score) - win(position.bestMoveUci === position.gameMoveUci ? lines[0].score : lines[0].score - position.lossCp) >= 13.9, position.fen);
    const sides = position.meta.players.split(" vs ");
    assert.strictEqual(sides[position.meta.sideToMove === "w" ? 0 : 1], position.mistake.name);
    assert.strictEqual(sides[position.meta.sideToMove === "w" ? 1 : 0], "(rival)");
    assert.ok(Object.values(PLAYERS).some((player) => player.name === position.mistake.name));
  }
  assert.strictEqual(Classics.displayName("(rival)", "en"), "Opponent");
});

test("practice: never today's challenge, the coming year's only when nothing else is left, the solved ones last", async () => {
  await Daily.load();
  const today = 40;
  const key = keyOf(today);
  const dayOf = new Map(readSource().map((entry, n) => [entry.fen, (n - today + Daily.count()) % Daily.count()]));
  const all = Daily.practice(key, 5000);
  assert.strictEqual(all.length, Daily.count() - 1);
  assert.strictEqual(new Set(all.map((position) => position.fen)).size, all.length);
  assert.ok(!all.some((position) => position.fen === Daily.position(key).fen));
  const free = Daily.count() - 1 - 365;
  assert.ok(all.slice(0, free).every((position) => dayOf.get(position.fen) > 365));
  const later = all.slice(0, 20).map((position) => position.fen);
  const next = Daily.practice(key, 5000, { later }).map((position) => position.fen);
  assert.deepStrictEqual(next.slice(-20).sort(), later.slice().sort());
  assert.strictEqual(Daily.practice(key, 10).length, 10);
  assert.deepStrictEqual(Daily.practice("hello", 10), []);
});

test("practice: one player only, or all of them taking turns", async () => {
  await Daily.load();
  const players = Daily.players();
  assert.deepStrictEqual(players.map((player) => player.account).sort(), Object.keys(PLAYERS).sort());
  players.forEach(({ account, name }) => {
    const own = Daily.practice("2027-01-05", 10, { account });
    assert.ok(own.length >= 5, `${name}: ${own.length}`);
    assert.ok(own.every((position) => position.mistake.name === name));
  });
  const names = Daily.practice("2027-01-05", 10).map((position) => position.mistake.name);
  assert.strictEqual(new Set(names).size, 10, "ten positions, ten players");
});

test("byFen brings the mistake back for a review", async () => {
  await Daily.load();
  const position = Daily.position("2027-03-01");
  assert.deepStrictEqual(Daily.byFen(position.fen), position);
  assert.strictEqual(Daily.byFen("nothing"), null);
});

test("spread: nobody twice in a row while there is someone else", () => {
  const make = (player, n) => Array.from({ length: n }, () => ({ player }));
  const order = spread([...make("nemsko", 5), ...make("gothamchess", 5), ...make("reyenigma", 3)], "nemsko").map((entry) => entry.player);
  assert.strictEqual(order.length, 13);
  assert.notStrictEqual(order[0], "nemsko");
  order.forEach((player, i) => assert.notStrictEqual(player, order[i - 1]));
});

(async () => {
  for (const [name, fn] of tests) {
    await fn();
    console.log(`  ok ${name}`);
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
