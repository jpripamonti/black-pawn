// Ludus.Recent (js/recent.js): mistakes of well-known players in their latest games, with a fake Chess.com and a fake engine.
"use strict";

const assert = require("assert");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..", "..");
["ludus", "chess", "scoring", "recent", "daily"].forEach((name) => require(path.join(repoRoot, "js", `${name}.js`)));
const { Recent, Daily } = globalThis.Ludus;
const { Chess, moveToUci } = globalThis.Ludus.chess;

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const SANS = "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8 Nf1 Be6".split(" ");
const pgn = (clock = "0:02:00") => `[Event "x"]\n\n${SANS.map((san, i) => `${Math.floor(i / 2) + 1}${i % 2 ? "..." : "."} ${san} {[%clk ${clock}]}`).join(" ")} 1-0`;
const plies = Recent.replay(pgn());
const MISTAKE = 18; // 10. Nbd2, by White

// Everything is level, but the chosen move gives up three pawns; `good` moves are as good as the best one.
const engine = (good = 3) => async (fen, depth, multiPv) => {
  const bad = fen.split(" ").slice(0, 2).join(" ") === plies[MISTAKE + 1].fen.split(" ").slice(0, 2).join(" ");
  const moves = new Chess(fen).generateMoves().map(moveToUci).filter((uci) => uci !== plies[MISTAKE].uci && !/x/.test(uci));
  return moves.slice(0, multiPv).map((uci, i) => ({ type: "cp", value: bad ? 300 : i < good ? -i : -300, pv: [uci] }));
};
const now = Math.floor(Date.now() / 1000);
const game = (account, extra) => ({
  rules: "chess", rated: true, time_class: "blitz", url: `https://www.chess.com/game/live/${account}`, end_time: now - 3600, pgn: pgn(),
  white: { username: account.toUpperCase(), rating: 2000 }, black: { username: "someone", rating: 2100 }, ...extra,
});
function site(players) {
  const asked = [];
  const fetchIt = async (url) => {
    asked.push(url);
    const [, account, rest] = /player\/([^/]+)\/games\/(.+)$/.exec(url);
    if (!players[account]) return { ok: false, status: 404 };
    return { ok: true, json: async () => (rest === "archives" ? { archives: [`https://api.chess.com/pub/player/${account}/games/2026/12`] } : { games: players[account] }) };
  };
  return { asked, fetchIt };
}

test("searchGame finds the mistake, and only with more than one good move and time on the clock", async () => {
  assert.strictEqual(plies.length, SANS.length);
  const found = await Recent.searchGame(engine(), Recent.gameOf(game("nemsko"), "nemsko", ["blitz"]), Recent.DEPTH);
  assert.strictEqual(found.uci, plies[MISTAKE].uci);
  assert.strictEqual(found.fen, plies[MISTAKE].fen);
  assert.strictEqual(found.score, -300);
  assert.strictEqual(await Recent.searchGame(engine(1), Recent.gameOf(game("nemsko"), "nemsko", ["blitz"]), Recent.DEPTH), null, "a single good move");
  assert.strictEqual(await Recent.searchGame(engine(), Recent.gameOf(game("nemsko", { pgn: pgn("0:00:05") }), "nemsko", ["blitz"]), Recent.DEPTH), null, "in a hurry");
  const black = game("x", { white: { username: "someone", rating: 2000 }, black: { username: "nemsko", rating: 2000 } });
  assert.strictEqual(await Recent.searchGame(engine(), Recent.gameOf(black, "nemsko", ["blitz"]), Recent.DEPTH), null, "the other side's mistake");
});

test("gameOf leaves out what does not suit", () => {
  assert.ok(Recent.gameOf(game("nemsko"), "nemsko", ["blitz"]));
  [{ rules: "chess960" }, { rated: false }, { time_class: "daily" }, { pgn: "" }, { black: { username: "someone", rating: 1000 } }]
    .forEach((extra) => assert.strictEqual(Recent.gameOf(game("nemsko", extra), "nemsko", ["blitz"]), null));
});

test("several players: one position of each, without those who have not played lately or do not answer", async () => {
  const { fetchIt } = site({ nemsko: [game("nemsko")], gothamchess: [game("gothamchess")], hikaru: [game("hikaru", { end_time: now - 90 * 86400 })] });
  const told = [];
  // The fake games are all the same one, and a position is not given twice: only the first player gets it.
  const found = await Recent.find({ accounts: ["nemsko", "hikaru", "nobody", "gothamchess"], count: 5, analyze: engine(), fetch: fetchIt, onProgress: (p) => told.push(`${p.account} ${p.found.length}`) });
  assert.deepStrictEqual(found.map((entry) => entry.player), ["nemsko"]);
  assert.deepStrictEqual(told, ["nemsko 0", "nemsko 1", "hikaru 1", "nobody 1", "gothamchess 1"]);
  const known = await Recent.find({ accounts: ["nemsko"], count: 5, analyze: engine(), fetch: fetchIt, known: [plies[MISTAKE].fen] });
  assert.deepStrictEqual(known, [], "not one that was already solved");
});

test("no answer is an error at once; a cancelled search ends quietly", async () => {
  const down = { asked: 0, fetchIt: async () => { down.asked += 1; throw new TypeError("network"); } };
  await assert.rejects(Recent.find({ accounts: ["nemsko", "hikaru"], count: 5, analyze: engine(), fetch: down.fetchIt }), { code: "offline" });
  assert.strictEqual(down.asked, 1);
  const controller = new AbortController();
  const { fetchIt } = site({ nemsko: [game("nemsko")] });
  const found = await Recent.find({ accounts: ["nemsko"], count: 5, analyze: async (...args) => { controller.abort(); return engine()(...args); }, fetch: fetchIt, signal: controller.signal });
  assert.deepStrictEqual(found, []);
});

test("a position found now plays like a saved one and says which day the game was", async () => {
  await Daily.load();
  const { fetchIt } = site({ nemsko: [game("nemsko", { end_time: Date.UTC(2027, 0, 1, 12) / 1000 })] });
  const [entry] = await Recent.find({ accounts: ["nemsko"], count: 1, analyze: engine(), fetch: fetchIt });
  const position = Daily.fromRecent(entry, "es");
  assert.strictEqual(position.mistake.name, "Nemsko");
  assert.strictEqual(position.meta.event, "Chess.com, blitz, 1 de enero");
  assert.strictEqual(position.meta.players, "Nemsko vs (rival)");
  assert.strictEqual(position.gameMoveSan, "Nbd2");
  assert.strictEqual(position.reference.depth, Recent.DEPTH.final);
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
