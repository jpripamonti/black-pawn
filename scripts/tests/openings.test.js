"use strict";

// Ludus.Openings (js/openings.js) over the bundled Lichess dataset (js/data/openings.data.js): names, where a game left the
// book and who did; the report, the download and the verdict of app.js for "where I left the book"; its screen
// (js/ui/book.js), and the entry with the two parts (js/ui/openings.js). The practice on the board: scripts/e2e/openings.js.
//
//   node scripts/tests/openings.test.js

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { load, localScripts } = require("./_load.js");
const { createFakeDom, createFakeLocalStorage } = require("./_fakedom.js");
const { createFakeIndexedDB } = require("./_fakeidb.js");
const { FakeDocument, findAll, byClass } = require("./_uidom.js");

const repoRoot = path.resolve(__dirname, "..", "..");
require(path.join(repoRoot, "js", "ludus.js"));
require(path.join(repoRoot, "js", "chess.js"));
const Openings = require(path.join(repoRoot, "js", "openings.js"));
require(path.join(repoRoot, "js", "theory.js"));
const { Chess, sanToMove } = globalThis.Ludus.chess;

const sans = (text) => text.split(/\s+/).filter(Boolean);

// Ana's games. A: Ana has White, an Italian Game (Moeller attack); her rival leaves the book on move 13. B: Ana has Black,
// a Sicilian Najdorf in the book to the end. C: Ana has White and leaves the book with 6.a3. D: Ana has Black and leaves it
// on move 2.
const GAME_A = sans("e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Bf6 Re1 Ne7 Rxe4 d6 Bg5 Bxg5 Nxg5 h6 Qe2 hxg5 Re1 Be6 dxe6 f6");
const GAME_B = sans("e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O");
const GAME_C = sans("e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 a3 h6");
const GAME_D = sans("e4 e5 Nf3 h5 Nxe5");

function pgnOf(moves, { white, black, result, site }) {
  const tokens = [];
  moves.forEach((san, ply) => {
    if (ply % 2 === 0) tokens.push(`${ply / 2 + 1}.`);
    tokens.push(san);
  });
  return [
    "[Event \"Rated blitz game\"]",
    `[Site "${site}"]`,
    "[Date \"2026.10.01\"]",
    `[White "${white}"]`,
    `[Black "${black}"]`,
    `[Result "${result}"]`,
    "",
    `${tokens.join(" ")} ${result}`,
    "",
  ].join("\n");
}

const PGN = [
  pgnOf(GAME_A, { white: "Ana", black: "Rival", result: "1-0", site: "https://lichess.org/aaaa1111" }),
  pgnOf(GAME_B, { white: "Otro", black: "Ana", result: "0-1", site: "https://lichess.org/bbbb2222" }),
  pgnOf(GAME_C, { white: "Ana", black: "Tercero", result: "0-1", site: "https://lichess.org/cccc3333" }),
  pgnOf(GAME_D, { white: "Cuarto", black: "Ana", result: "1/2-1/2", site: "https://lichess.org/dddd4444" }),
].join("\n");

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// ---------------------------------------------------------------- the module

test("the data file is what scripts/build-openings.js makes of data/openings/ (no stale or hand-edited data)", () => {
  const { OUTPUTS } = require(path.join(repoRoot, "scripts", "build-openings.js"));
  OUTPUTS.forEach(({ file, body }) => assert.strictEqual(fs.readFileSync(file, "utf8"), body(), "run node scripts/build-openings.js"));
});

test("positionKey: move counters do not count, and an en passant square only when a capture en passant is possible", async () => {
  const play = (moves) => {
    const chess = new Chess();
    sans(moves).forEach((san) => chess.makeMove(sanToMove(san, chess)));
    return chess.fen();
  };
  // 1.d4 Nf6 2.c4 (en passant square c3 in the FEN) and 1.c4 Nf6 2.d4 (d3): the same position.
  const a = play("d4 Nf6 c4");
  const b = play("c4 Nf6 d4");
  assert.notStrictEqual(a, b, "the FENs differ");
  assert.strictEqual(Openings.positionKey(a), Openings.positionKey(b));
  assert.ok(/ - $/.test(Openings.positionKey(a)) || / -$/.test(Openings.positionKey(a)));
  // A capture en passant that is possible keeps its square.
  const ep = play("e4 a6 e5 d5");
  assert.ok(/ d6$/.test(Openings.positionKey(ep)), Openings.positionKey(ep));
});

test("classifyGame: the deepest named position, the move that left the book, who played it and from where", async () => {
  await Openings.load();
  assert.ok(Openings.count() > 3800, "the whole dataset");
  const a = Openings.classifyGame({ sanMoves: GAME_A });
  assert.strictEqual(a.family, "Italian Game");
  assert.ok(/^Italian Game: Classical Variation/.test(a.name), a.name);
  assert.strictEqual(a.eco, "C54");
  assert.deepStrictEqual([a.left.ply, a.left.by, a.left.san], [25, "b", "h6"], "a departure on move 13 counts like any other");
  const c = Openings.classifyGame({ sanMoves: GAME_C });
  assert.deepStrictEqual([c.left.ply, c.left.by, c.left.san, c.left.uci], [10, "w", "a3", "a2a3"]);
  assert.strictEqual(c.name, "Italian Game: Classical Variation, Center Attack");
  assert.ok(Openings.entry(c.left.fen), "the position before it is in the book");
  assert.strictEqual(Openings.classifyGame({ sanMoves: GAME_D }).left.ply, 3, "and so does one on move 2");
  // A game that ends in the book did not leave it.
  assert.strictEqual(Openings.classifyGame({ sanMoves: sans("e4 c5") }).left, null);
  // Not from the initial position, or nothing legal: no name.
  assert.strictEqual(Openings.classifyGame({ startFen: "8/8/8/8/8/8/8/K6k w - - 0 1", sanMoves: ["Kb1"] }), null);
  assert.strictEqual(Openings.classifyGame({ sanMoves: ["Ke2"] }), null);
});

test("classifyGame: where the list of the book just ends nobody left it, however long the line", async () => {
  await Openings.load();
  const { Theory } = globalThis.Ludus;
  await Theory.load();
  let longest = Theory.line(0);
  let ends = 0;
  for (let index = 0; index < Theory.count(); index += 1) {
    const line = Theory.line(index);
    if (line.sans.length > longest.sans.length) longest = line;
    if (index % 40) continue;
    const chess = new Chess();
    line.sans.forEach((san) => chess.makeMove(sanToMove(san, chess)));
    if (Openings.continuations(chess.fen()).length) continue;
    const move = chess.generateMoves()[0];
    if (!move) continue;
    ends += 1;
    const game = Openings.classifyGame({ sanMoves: line.sans.concat(globalThis.Ludus.chess.moveToSan(chess, move)) });
    assert.strictEqual(game.left, null, line.name);
  }
  assert.ok(ends > 30, `${ends} lines tried`);
  assert.ok(longest.sans.length < Openings.MAX_SCAN_PLY, `the longest line has ${longest.sans.length} plies`);
  assert.strictEqual(Openings.classifyGame({ sanMoves: longest.sans }).ply, longest.sans.length - 1, "it is followed to its end");
  // One ply before the end of the longest line, another move does leave the book.
  const chess = new Chess();
  longest.sans.slice(0, -1).forEach((san) => chess.makeMove(sanToMove(san, chess)));
  const book = Openings.continuations(chess.fen()).map((move) => move.uci);
  const off = chess.generateMoves().find((move) => !book.includes(globalThis.Ludus.chess.moveToUci(move)));
  const left = Openings.classifyGame({ sanMoves: longest.sans.slice(0, -1).concat(globalThis.Ludus.chess.moveToSan(chess, off)) }).left;
  assert.strictEqual(left.ply, longest.sans.length - 1);
});

test("classifyGame: a transposition finds the same name (another move order to the Nimzo-Indian)", async () => {
  await Openings.load();
  const usual = Openings.classifyGame({ sanMoves: sans("d4 Nf6 c4 e6 Nc3 Bb4 a3") });
  const other = Openings.classifyGame({ sanMoves: sans("c4 e6 Nc3 Nf6 d4 Bb4 a3") });
  assert.strictEqual(usual.name, "Nimzo-Indian Defense: Sämisch Variation");
  assert.strictEqual(other.name, usual.name);
  assert.strictEqual(other.left, null, "every position of the other order is in the book too");
  // Through a position no line passes, back into a named one: 1.Nf3 d5 2.d4 is the Queen's Pawn Game.
  const reti = Openings.classifyGame({ sanMoves: sans("Nf3 d5 d4 Nf6 c4 e6 Nc3 Be7") });
  assert.strictEqual(reti.family, "Queen's Gambit Declined");
  assert.strictEqual(reti.left, null, "a detour that comes back did not leave the book");
});

test("continuations: the legal moves that stay in the book, named ones first, with what they lead to", async () => {
  await Openings.load();
  const chess = new Chess();
  sans("e4 e5 Nf3 Nc6 Bc4 Bc5").forEach((san) => chess.makeMove(sanToMove(san, chess)));
  const here = Openings.entry(chess.fen());
  assert.strictEqual(here.name, "Italian Game: Giuoco Piano");
  const moves = Openings.continuations(chess.fen());
  const bySan = Object.fromEntries(moves.map((m) => [m.san, m]));
  assert.strictEqual(bySan.c3.name, "Italian Game: Classical Variation");
  assert.strictEqual(bySan.b4.name, "Italian Game: Evans Gambit");
  assert.strictEqual(bySan.d3.name, "Italian Game: Giuoco Pianissimo");
  assert.ok(moves.every((m) => /^[a-h][1-8][a-h][1-8]/.test(m.uci)));
  const firstUnnamed = moves.findIndex((m) => !m.name);
  assert.ok(firstUnnamed === -1 || moves.slice(firstUnnamed).every((m) => !m.name), "named ones first");
  assert.ok(!bySan.a3, "a move off the book is not listed");
  // All of them, not a few: any one is a right answer.
  assert.strictEqual(Openings.continuations(Chess.START_FEN).length, 20);
  // Out of the book there is nothing to list.
  chess.makeMove(sanToMove("a3", chess));
  assert.deepStrictEqual(Openings.continuations(chess.fen()), []);
});

const gameOf = (color, result, sanMoves, more) => Object.assign({ color, result, sanMoves, opening: Openings.classifyGame({ sanMoves }) }, more);

test("groupByFamily: by family and colour, results, how often the person left the book and on which move", async () => {
  await Openings.load();
  const groups = Openings.groupByFamily([
    gameOf("w", "win", GAME_A),
    gameOf("w", "loss", GAME_C),
    gameOf("w", "draw", GAME_C),
    gameOf("b", "win", GAME_B),
    gameOf("b", "loss", GAME_C),
    { color: "w", result: "win", sanMoves: [], opening: null },
  ]);
  assert.deepStrictEqual(groups.map((g) => `${g.color}|${g.family}|${g.games}`), ["w|Italian Game|3", "b|Italian Game|1", "b|Sicilian Defense|1"]);
  const [italian, rivals, najdorf] = groups;
  assert.deepStrictEqual([italian.wins, italian.draws, italian.losses], [1, 1, 1]);
  assert.deepStrictEqual([italian.leftByMe, italian.leftByThem, italian.leftMove], [2, 1, 6]);
  assert.strictEqual(italian.variations.reduce((sum, v) => sum + v.games, 0), 3);
  assert.deepStrictEqual([rivals.leftByMe, rivals.leftByThem, rivals.leftMove], [0, 1, 0], "White left it: not the person");
  assert.deepStrictEqual([najdorf.leftByMe, najdorf.leftByThem], [0, 0]);
});

test("departures: only where the person left the book, a repeated position once with all its games", async () => {
  await Openings.load();
  const other = GAME_C.slice(0, 10).concat("h3"); // the same position, another move
  const list = Openings.departures([
    gameOf("w", "win", GAME_A), gameOf("b", "win", GAME_B), gameOf("b", "draw", GAME_D), gameOf("b", "win", GAME_C),
    gameOf("w", "loss", GAME_C, { opponent: "Tercero" }), gameOf("w", "win", other),
  ]);
  assert.deepStrictEqual(list.map((item) => [item.color, item.sans.length, item.games.map((game) => game.san)]), [["w", 10, ["a3", "h3"]], ["b", 3, ["h5"]]]);
  assert.strictEqual(list[0].games[0].game.opponent, "Tercero");
  list.forEach((item) => {
    assert.ok(/^d_[0-9a-f]{14}$/.test(item.id), item.id);
    const book = Openings.continuations(item.fen).map((move) => move.uci);
    assert.ok(book.length && item.games.every((game) => !book.includes(game.uci)));
  });
});

test("displayName: the name in Spanish, English for what has no Spanish name, and the stored name untouched", async () => {
  await Openings.load();
  const es = (name) => Openings.displayName(name, "es");
  assert.strictEqual(es("Barnes Opening: Fool's Mate"), "Apertura Barnes: Mate del Loco");
  assert.strictEqual(es("Italian Game"), "Partida Italiana");
  assert.strictEqual(es("Sicilian Defense: Najdorf Variation, English Attack"), "Defensa Siciliana: Variante Najdorf, Ataque Inglés");
  assert.strictEqual(es("King's Gambit Declined: Falkbeer Countergambit Accepted"), "Gambito de Rey declinado: Contragambito Falkbeer aceptado");
  // Family without a Spanish name, a piece without one, and a name that is not in the dataset.
  assert.strictEqual(es("Lemming Defense"), "Lemming Defense");
  assert.strictEqual(es("Alekhine Defense: The Squirrel"), "Defensa Alekhine: The Squirrel");
  assert.strictEqual(es("constructor: toString"), "constructor: toString");
  assert.strictEqual(es(""), "");
  // The moves inside a name are written with the reader's piece letters.
  assert.strictEqual(es("London System, with Bd3"), "Sistema Londres, con Ad3");
  assert.strictEqual(es("Benoni Defense: King's Pawn Line, with Nge2"), "Defensa Benoni: Línea del Peón de Rey, con Cge2");
  assert.strictEqual(Openings.displayName("London System, with Bd3", "en"), "London System, with Bd3");
  // The pieces that come back most often are not left half in English.
  assert.strictEqual(es("Sicilian Defense: Wing Gambit, Abrahams Variation"), "Defensa Siciliana: Gambito del Ala, Variante Abrahams");
  assert.strictEqual(es("Sicilian Defense: Accelerated Dragon, Maróczy Bind"), "Defensa Siciliana: Dragón Acelerado, Atadura Maróczy");
  assert.strictEqual(es("Slav Defense: Modern Main Line"), "Defensa Eslava: Línea principal moderna");
  ["Modern Exchange Variation", "Delayed Exchange Variation", "Exchange Line", "Classical Main Line", "Hedgehog", "Quiet Variation", "Anglo-Slav Variation", "Fried Liver Attack"]
    .forEach((part) => assert.notStrictEqual(es(`English Opening: ${part}`), `Apertura Inglesa: ${part}`, `${part} has a Spanish name`));
  // Two openings never read the same, and the usual families all have a Spanish name.
  const data = globalThis.Ludus.OpeningsData;
  const seen = new Map();
  new Set(data.names.split("\n").map((line) => {
    const [, family, rest] = line.split("\t");
    return rest ? `${data.families[family]}: ${rest}` : data.families[family];
  })).forEach((name) => {
    assert.ok(!seen.has(es(name)), `"${name}" and "${seen.get(es(name))}" are both "${es(name)}"`);
    seen.set(es(name), name);
  });
  const lines = new Map();
  data.names.split("\n").forEach((line) => {
    const family = data.families[line.split("\t")[1]];
    lines.set(family, (lines.get(family) || 0) + 1);
  });
  lines.forEach((count, family) => assert.ok(count < 15 || /^Pterodactyl/.test(family) || es(family) !== family, `${family} has no Spanish name`));
  // One name per opening in the app: the classic games write these the same way.
  require(path.join(repoRoot, "js", "data", "classics.data.js"));
  const classics = new Set(globalThis.Ludus.ClassicsData.games.map((game) => game.opening.es.split(/ \(|, /)[0]));
  ["Caro-Kann Defense", "French Defense", "Dutch Defense", "Sicilian Defense", "Ruy Lopez", "Queen's Gambit Declined", "King's Gambit Accepted", "Four Knights Game", "Old Indian Defense", "Nimzo-Indian Defense", "Semi-Slav Defense"]
    .forEach((family) => assert.ok(classics.has(es(family)), `${family}: "${es(family)}" is not how the classic games write it`));
});

// ---------------------------------------------------------------- the game core

function loadApp(indexedDB) {
  const dom = createFakeDom({ languages: ["en"] });
  const uiScripts = localScripts().filter((script) => script.startsWith("js/ui/"));
  const env = load({
    dom,
    console: { log() {}, info() {}, debug() {}, warn() {}, error: console.error },
    app: false,
    skip: uiScripts,
    globals: { requestAnimationFrame: (fn) => setTimeout(fn, 0), indexedDB },
  });
  const Ludus = env.context.Ludus;
  // The data file, as the browser's loadScript would run it.
  vm.runInContext(fs.readFileSync(path.join(repoRoot, "js", "data", "openings.data.js"), "utf8"), env.context, { filename: "openings.data.js" });
  Ludus.ui = {};
  Ludus.Screens = {};
  Ludus.shell = { mount() {} };
  ["home", "classics", "notebook", "progress", "museum", "settings", "account", "openings", "theory", "book"].forEach((name) => {
    Ludus.Screens[name] = { mount(container) { container.appendChild(dom.document.createElement("div")); }, show() {}, hide() {} };
  });
  vm.runInContext(fs.readFileSync(path.join(repoRoot, "app.js"), "utf8"), env.context, { filename: "app.js" });
  return env;
}

test("the report: the newest saved download, each game named, with its moves, its result, the rival and the year", async () => {
  const idb = createFakeIndexedDB();
  const first = loadApp(idb);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await first.context.ownOpeningsReport())), { status: "empty" });
  await first.context.writeCachedRemotePgn("lichess|ana|sig", { provider: "lichess", username: "Ana", text: PGN, games: 4 });

  const env = loadApp(idb); // another visit: only what was saved
  const report = await env.context.ownOpeningsReport();
  assert.deepStrictEqual([report.status, report.provider, report.username], ["ok", "lichess", "Ana"]);
  assert.ok(report.fetchedAt > 0);
  assert.deepStrictEqual(Array.from(report.games, (g) => [g.color, g.result, g.opening.family, g.opponent, g.year].join("|")), [
    "w|win|Italian Game|Rival|2026", "b|win|Sicilian Defense|Otro|2026", "w|loss|Italian Game|Tercero|2026", "b|draw|King's Knight Opening|Cuarto|2026",
  ]);
  const left = env.context.Ludus.Openings.departures(report.games);
  assert.deepStrictEqual(Array.from(left, (item) => item.games[0].san).sort(), ["a3", "h5"]);
});

test("the normal training with own games still looks at every move, the first ones too", async () => {
  const env = loadApp(createFakeIndexedDB());
  env.context.getActivePgnTextSources = async () => [{ name: "games.pgn", text: PGN, username: "Ana" }];
  const ctx = await env.context.loadCandidateAnalysisContext({ moveTimeMs: 250, thresholdCp: 80 });
  const own = (moves, first) => moves.filter((san, ply) => ply % 2 === first).length;
  assert.strictEqual(ctx.queueStats.playerMoves, own(GAME_A, 0) + own(GAME_B, 1) + own(GAME_C, 0) + own(GAME_D, 1));
  assert.ok(ctx.candidates.some((c) => c.ply < 4) && ctx.candidates.some((c) => c.ply > 24));
});

test("judgeMove: another good move, somewhat worse, a mistake; without the strong engine, no verdict", async () => {
  const env = loadApp(createFakeIndexedDB());
  const line = (uci, value) => ({ multipv: 1, depth: 14, score: { type: "cp", value }, pv: [uci] });
  let played = 0;
  let source = "stockfish";
  Object.assign(env.context, {
    ensureStockfishLoading: () => {},
    waitForEngineToLoad: async () => {},
    isUsingFallbackEngine: () => source !== "stockfish",
    analyzePosition: async (fen, options = {}) => ({ lines: [options.searchMoves ? line(options.searchMoves[0], played) : line("e2e4", 40)], source, depth: 14, aborted: false }),
  });
  const judge = (uci) => env.context.judgeMove({ fen: Chess.START_FEN, uci });
  assert.deepStrictEqual(Object.assign({}, await judge("e2e4")), { verdict: "fine", lossCp: 0 });
  const seen = [];
  for (played of [10, -40, -400]) seen.push((await judge("a2a3")).verdict);
  assert.deepStrictEqual(seen, ["fine", "worse", "bad"]);
  assert.strictEqual((await judge("a2a3")).lossCp, 440);
  source = "local";
  assert.strictEqual((await judge("a2a3")).verdict, "unknown");
});

test("downloadGames: ready, a failure in words, a no to the privacy question, and a username that cannot be right", async () => {
  const env = loadApp(createFakeIndexedDB());
  let failure = null;
  const asked = [];
  env.context.fetchLichessPgn = async () => {
    asked.push(env.run("getConfiguredRemoteUsername()"));
    env.context.setDownloadFailure(failure);
    return !failure;
  };
  const get = (username) => env.context.downloadGames({ provider: "lichess", username });
  assert.strictEqual((await get("Ana")).status, "ready");
  assert.deepStrictEqual(asked, ["Ana"]);
  failure = { key: "download.error.notFound", params: { provider: "Lichess", user: "Ana" }, actions: [] };
  const missing = await get("Ana");
  assert.strictEqual(missing.status, "failed");
  assert.ok(missing.message.includes("Ana") && !missing.message.includes("download.error"), missing.message);
  failure = { key: "download.error.notFound", params: {}, kind: "consent" };
  assert.strictEqual((await get("Ana")).status, "stopped");
  assert.strictEqual((await get("?")).field, "username");
  assert.strictEqual(asked.length, 3, "nothing is asked for a name that cannot exist");
  assert.strictEqual(env.run("STATE.setupWizard.freshGamesFor"), "");
});

test("the report by account: every saved account is listed, the chosen one is read, an unknown one falls back to the default", async () => {
  const idb = createFakeIndexedDB();
  const seed = loadApp(idb);
  await seed.context.writeCachedRemotePgn("lichess|ana|sig", { provider: "lichess", username: "Ana", text: PGN, games: 2 });
  await new Promise((resolve) => setTimeout(resolve, 5));
  await seed.context.writeCachedRemotePgn("chesscom|ana|sig", { provider: "chesscom", username: "ana", text: PGN, games: 2 });
  // An older download of the same account does not make a second entry.
  await seed.context.writeCachedRemotePgn("chesscom|ana|other", { provider: "chesscom", username: "Ana", text: PGN, games: 2 });

  const env = loadApp(idb);
  const ids = (report) => Array.from(report.accounts, (a) => `${a.provider}|${a.username.toLowerCase()}`);
  const def = await env.context.ownOpeningsReport();
  assert.strictEqual(def.provider, "chesscom", "no choice: the newest download");
  assert.deepStrictEqual(ids(def).sort(), ["chesscom|ana", "lichess|ana"]);
  const lichess = await env.context.ownOpeningsReport({ provider: "lichess", username: "ANA" });
  assert.strictEqual(lichess.provider, "lichess");
  assert.strictEqual(lichess.username, "Ana");
  assert.strictEqual(lichess.games.length, 4);
  const unknown = await env.context.ownOpeningsReport({ provider: "lichess", username: "nobody" });
  assert.strictEqual(unknown.provider, "chesscom");
  // The tab's own download comes first by default, and is the same account as its saved copy.
  env.run(`STATE.remotePgnSources = [{ provider: "lichess", username: "Ana", text: ${JSON.stringify(PGN)} }]`);
  const live = await env.context.ownOpeningsReport();
  assert.strictEqual(live.provider, "lichess");
  assert.strictEqual(live.accounts.length, 2);
});

// ---------------------------------------------------------------- the screens

function screenEnv({ language = "en", report = null, reportError = null, saved = [] } = {}) {
  const doc = new FakeDocument();
  const sandbox = { console: Object.assign({}, console, { error() {} }), setTimeout, clearTimeout, Date, Math, JSON, Object, Array, String, Number, Promise, Map, Set, Intl, URL, structuredClone };
  sandbox.document = doc;
  sandbox.window = sandbox;
  sandbox.navigator = { languages: [language], language };
  sandbox.localStorage = createFakeLocalStorage(new Map());
  const context = vm.createContext(sandbox);
  ["js/ludus.js", "js/chess.js", "js/openings.js", "js/theory.js", "js/data/openings.data.js", "js/data/theory.data.js", "js/data/ideas.data.js", "js/ui/kit.js", "js/ui/openings.js", "js/ui/theory.js", "js/ui/book.js"].forEach((rel) => {
    vm.runInContext(fs.readFileSync(path.join(repoRoot, rel), "utf8"), context, { filename: rel });
  });
  const Ludus = context.Ludus;
  Ludus.i18n.setLanguage(language, { persist: false });
  const asked = [];
  const downloads = [];
  Ludus.Profile = { theory: { positions: () => saved, counts: () => ({ total: 3, due: 2 }) } };
  Ludus.game = {
    downloads: { result: { status: "ready" } },
    downloadGames: async (options) => {
      downloads.push(JSON.parse(JSON.stringify(options)));
      return Ludus.game.downloads.result;
    },
    openingsReport: async (choice) => {
      asked.push(choice ? JSON.parse(JSON.stringify(choice)) : null);
      if (reportError) throw reportError;
      return typeof report === "function" ? report(choice) : report;
    },
  };
  const el = doc.createElement("section");
  doc.body.appendChild(el);
  Ludus.Screens.book.mount(el);
  return { Ludus, screen: Ludus.Screens.book, el, asked, downloads, doc };
}

const text = (node) => node.textContent.replace(/\s+/g, " ").trim();
const all = (root, className) => findAll(root, byClass(className));
const byKey = (root, key) => findAll(root, (node) => node.getAttribute && node.getAttribute("data-fkey") === key)[0];
const tick = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

function sampleReport(accounts) {
  const chosen = { provider: "chesscom", username: "jpr82" };
  return {
    status: "ok", ...chosen, fetchedAt: Date.now(), accounts: accounts || [chosen],
    games: [gameOf("w", "win", GAME_A), gameOf("w", "loss", GAME_C), gameOf("w", "loss", GAME_C), gameOf("b", "draw", GAME_B), gameOf("b", "win", GAME_D)],
  };
}

test("the list: how often the person left the book, the openings by colour, and a practice only where there is something to practise", async () => {
  await Openings.load();
  for (const language of ["en", "es"]) {
    const en = language === "en";
    const { el, screen } = screenEnv({ language, report: sampleReport() });
    screen.show();
    await tick();
    assert.ok(text(el).includes(en ? "You left the book in 3 of 5 games." : "Te fuiste del libro en 3 de 5 partidas."), text(el));
    assert.ok(text(el).includes(en ? "There are 2 positions" : "Hay 2 posiciones"), "the repeated position counts once");
    assert.ok(text(el).includes("Chess.com · jpr82"));
    assert.deepStrictEqual(all(el, "book-color").map((node) => node.getAttribute("data-color")), ["w", "b"]);
    const cards = all(el, "book-card");
    assert.deepStrictEqual(cards.map((c) => `${c.getAttribute("data-color")}|${c.getAttribute("data-family")}`), ["w|Italian Game", "b|King's Knight Opening", "b|Sicilian Defense"]);
    const italian = text(cards[0]);
    assert.strictEqual(text(all(cards[0], "book-card-title")[0]), en ? "Italian Game" : "Partida Italiana");
    assert.ok(italian.includes(en ? "You left the book in 2 of 3, most often on move 6" : "Te fuiste del libro en 2 de 3, más seguido en la jugada 6"), italian);
    assert.ok(italian.includes(en ? "1 won, 0 drawn, 2 lost" : "1 ganadas, 0 tablas, 2 perdidas"), italian);
    const buttons = cards.map((card) => findAll(card, (node) => node.tagName === "BUTTON").length);
    assert.deepStrictEqual(buttons, [1, 1, 0]);
    // Nothing on the screen calls it a mistake or stops at move 12.
    assert.ok(!/first 12|primeras 12/.test(text(el)));
    assert.ok(text(el).includes(en ? "Leaving it is not a mistake by itself" : "Salir de él no es un error por sí solo"));
  }
});

test("the order of a practice: due reviews, then new positions; nothing left: all of them, the first to come back first", () => {
  const { helpers } = require(path.join(repoRoot, "js", "ui", "book.js"));
  const items = ["a", "b", "c", "d"].map((id) => ({ id, color: "w" }));
  const saved = [{ lineId: "a", color: "w", due: 900 }, { lineId: "b", color: "w", due: 50 }, { lineId: "c", color: "w", due: 20 }, { lineId: "d", color: "b", due: 1 }];
  const ids = (list) => list.map((item) => item.id).join("");
  const now = helpers.queueOf(items, saved, 100);
  assert.deepStrictEqual([ids(now.pending), ids(now.all), now.nextDue], ["cbd", "cbd", 900], "d was practised with the other colour only");
  const later = helpers.queueOf(items.slice(0, 2), saved, 10);
  assert.deepStrictEqual([ids(later.pending), ids(later.all), later.nextDue], ["", "ba", 50]);
  const played = helpers.playedMoves({ games: [{ san: "a3", uci: "a2a3", game: 1 }, { san: "h3", uci: "h2h3", game: 2 }, { san: "h3", uci: "h2h3", game: 3 }] });
  assert.deepStrictEqual(played.map((move) => [move.san, move.games.length]), [["h3", 2], ["a3", 1]]);
});

test("with games of several accounts a selector picks one, and the choice stays for the session", async () => {
  await Openings.load();
  const accounts = [{ provider: "chesscom", username: "jpr82" }, { provider: "lichess", username: "juan" }];
  const one = screenEnv({ report: sampleReport() });
  one.screen.show();
  await tick();
  assert.strictEqual(all(one.el, "book-account").length, 0, "one account: no selector");
  const env = screenEnv({ report: (choice) => Object.assign(sampleReport(accounts), choice || accounts[0]) });
  env.screen.show();
  await tick();
  const select = all(env.el, "book-account-select")[0];
  assert.strictEqual(select.value, "chesscom|jpr82");
  select.value = "lichess|juan";
  select.dispatch("change", {});
  await tick();
  assert.ok(text(all(env.el, "book-source")[0]).includes("juan"));
  env.screen.hide();
  env.screen.show();
  await tick();
  assert.deepStrictEqual(env.asked, [null, accounts[1], accounts[1]]);
});

test("without games: the download is asked for right there; its error is told, and then the list comes", async () => {
  await Openings.load();
  let have = false;
  const env = screenEnv({ report: () => (have ? sampleReport() : { status: "empty" }) });
  env.screen.show();
  await tick();
  const submit = () => findAll(env.el, (node) => node.tagName === "FORM")[0].dispatch("submit", { preventDefault() {} });
  byKey(env.el, "form-chesscom").click();
  const input = byKey(env.el, "form-user");
  input.value = "jpr82";
  input.dispatch("input", { currentTarget: input });
  env.Ludus.game.downloads.result = { status: "failed", message: "Nobody has that name" };
  submit();
  await tick();
  assert.ok(text(all(env.el, "field-error")[0]).includes("Nobody has that name"));
  assert.strictEqual(byKey(env.el, "form-user").getAttribute("value") || byKey(env.el, "form-user").value, "jpr82", "what was typed stays");
  have = true;
  env.Ludus.game.downloads.result = { status: "ready" };
  submit();
  await tick();
  assert.deepStrictEqual(env.downloads, [{ provider: "chesscom", username: "jpr82" }, { provider: "chesscom", username: "jpr82" }]);
  assert.ok(all(env.el, "book-card").length > 0);
  const broken = screenEnv({ reportError: new Error("broken") });
  broken.screen.show();
  await tick();
  assert.strictEqual(all(broken.el, "book-error").length, 1);
});

test("the entry: three options, theory first with what is due; texts in both languages", () => {
  const { Ludus, doc } = screenEnv({ language: "es" });
  const el = doc.createElement("section");
  doc.body.appendChild(el);
  Ludus.Screens.openings.mount(el);
  const options = all(el, "openings-option");
  assert.deepStrictEqual(options.map((node) => node.getAttribute("data-openings")), ["theory", "book", "duel"]);
  let asked = null;
  Ludus.Screens.home = { openDuelSetup: (choice) => { asked = choice; } };
  options[2].dispatch("click");
  assert.strictEqual(asked && asked.source, "openings");
  assert.ok(/^Aprender teoría.*Tenés 2 líneas para repasar hoy/.test(text(options[0])), text(options[0]));
  assert.ok(/^Donde me fui del libro/.test(text(options[1])));
  const holes = (value) => Array.from(String(value).matchAll(/\{(\w+)\}/g), (m) => m[1]).sort().join(",");
  ["openings", "book"].forEach((name) => {
    const { TEXT } = Ludus.Screens[name];
    assert.deepStrictEqual(Object.keys(TEXT.es).sort(), Object.keys(TEXT.en).sort());
    Object.keys(TEXT.es).forEach((k) => {
      assert.ok(TEXT.es[k] && TEXT.en[k], k);
      assert.strictEqual(holes(TEXT.es[k]), holes(TEXT.en[k]), k);
    });
  });
});

test("displayName: a translated language, with the moves in its letters and English for what it lacks", async () => {
  await Openings.load();
  globalThis.LUDUS_LANG = { fr: { ui: {}, data: {}, openings: { families: { "Sicilian Defense": "Défense sicilienne", "London System": "Système de Londres" }, parts: { "Najdorf Variation": "Variante Najdorf", "with Bd3": "avec Bd3" } } } };
  try {
    assert.strictEqual(Openings.displayName("Sicilian Defense: Najdorf Variation, English Attack", "fr"), "Défense sicilienne\u00a0: Variante Najdorf, English Attack");
    assert.strictEqual(Openings.displayName("London System, with Bd3", "fr").replace(/^.*?(?=\S+$)/, ""), "Fd3");
    assert.strictEqual(Openings.displayName("Sicilian Defense", "ru"), "Sicilian Defense");
  } finally {
    delete globalThis.LUDUS_LANG;
  }
});

(async () => {
  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  ok  ${name}`);
    } catch (error) {
      failed += 1;
      console.error(`  FAIL ${name}\n${error && error.stack ? error.stack : error}`);
    }
  }
  if (failed) {
    console.error(`openings.test.js: ${failed} failed`);
    process.exit(1);
  }
  console.log(`openings.test.js passed (${tests.length} tests)`);
  process.exit(0);
})();
