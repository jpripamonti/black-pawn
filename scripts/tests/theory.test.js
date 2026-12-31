// «Teoría de aperturas»: Ludus.Theory (js/theory.js) over the bundled lines (js/data/theory.data.js), the short list of
// data/openings/theory.json against what Stockfish said about it (data/openings/theory-check.json), one pass over a line,
// and what the profile keeps (Ludus.Profile.theory: boxes, dates, points, merging). Browser: scripts/e2e/theory.js.
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..", "..");
require(path.join(repoRoot, "js/ludus.js"));
require(path.join(repoRoot, "js/chess.js"));
require(path.join(repoRoot, "js/openings.js"));
require(path.join(repoRoot, "js/theory.js"));
require(path.join(repoRoot, "js/profile.js"));
require(path.join(repoRoot, "js/ui/theory.js"));
const { Ludus } = globalThis;
const { Theory, Profile } = Ludus;
const { Chess, sanToMove } = Ludus.chess;
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(repoRoot, rel), "utf8"));

const DAY = 86400000;
const T0 = new Date(2026, 2, 2, 10, 0, 0).getTime();

function profileEnv(start = T0) {
  const map = new Map();
  const storage = {
    get: (key, fallback) => (map.has(key) ? JSON.parse(map.get(key)) : fallback),
    set: (key, value) => { map.set(key, JSON.stringify(value)); return true; },
    remove: (key) => { map.delete(key); return true; },
    keys: (prefix) => Array.from(map.keys()).filter((key) => key.startsWith(prefix || "")),
  };
  const clock = { t: start };
  let n = 0;
  const p = Profile.createInstance({ storage, bus: { on() {}, off() {}, emit() {} }, now: () => clock.t, uid: (prefix) => `${prefix || ""}u${(n += 1)}`, i18n: Ludus.i18n, rethrow: true, listenStorage: false });
  p.ensureActive();
  return { p, clock };
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const lineOf = (moves) => {
  const found = Theory.line(`t_${Ludus.util.hashString(moves)}`);
  assert.ok(found, moves);
  return found;
};
const SCOTCH = "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5";

function playAll(line, color, { wrongAt = -1 } = {}) {
  const run = Theory.createRun({ line, color, mode: "recall" });
  while (!run.done()) {
    if (!run.yourTurn()) {
      run.reply();
      continue;
    }
    const chess = new Chess(run.fen());
    const move = sanToMove(line.sans[run.ply()], chess);
    if (run.ply() === wrongAt) run.reveal();
    assert.strictEqual(run.play(Chess.indexToSquare(move.from), Chess.indexToSquare(move.to)).kind, "right");
  }
  return run.result();
}

test("the lines: every named line of the dataset, legal, each with its own id", () => {
  assert.strictEqual(Theory.count(), Ludus.Openings.names().length);
  const ids = new Set();
  for (let index = 0; index < Theory.count(); index += 1) {
    const line = Theory.line(index);
    ids.add(line.id);
    const chess = new Chess();
    line.sans.forEach((san) => {
      const move = sanToMove(san, chess);
      assert.ok(move, `${line.name}: ${san}`);
      chess.makeMove(move);
    });
    assert.strictEqual(Theory.line(line.id), line);
  }
  assert.strictEqual(ids.size, Theory.count());
});

test("the short list: 38 openings, and Stockfish finds nothing bad in the moves it teaches", () => {
  const check = readJson("data/openings/theory-check.json");
  assert.ok(check.depth >= 18);
  const list = [...Theory.featured("w"), ...Theory.featured("b")];
  assert.deepStrictEqual([Theory.featured("w").length, Theory.featured("b").length], [18, 20]);
  assert.strictEqual(new Set(list.map(({ family, color }) => `${color}:${family}`)).size, list.length);
  // A gambit and some sharp defences give something away: theory.json says how much ("limits").
  const limits = new Map(readJson("data/openings/theory.json").openings.map((opening) => [`${opening.color}:${opening.family}`, opening.limits]));
  list.forEach(({ family, color, lines }) => {
    const limit = Object.assign({ loss: 60, end: color === "w" ? -30 : -90 }, limits.get(`${color}:${family}`));
    assert.ok(limit.loss <= 110 && limit.end >= -120, family);
    assert.ok(lines.length >= 1 && lines.length <= 6, family);
    lines.forEach((line) => {
      const seen = check.lines[`${color} ${line.sans.join(" ")}`];
      assert.ok(seen, `run node scripts/dev/check-theory-lines.js: ${line.name}`);
      assert.ok(seen.loss <= limit.loss, `${line.name}: a move of the person loses ${seen.loss}`);
      assert.ok(seen.end >= limit.end, `${line.name}: ends at ${seen.end}`);
    });
  });
});

test("the ideas: every line of the short list says how it goes on, its key moves say why, and the moves read in each language", () => {
  [...Theory.featured("w"), ...Theory.featured("b")].forEach(({ family, color, lines }) => {
    ["es", "en"].forEach((lang) => {
      assert.ok(Theory.about(family, color, lang), `${family} ${lang}`);
      lines.forEach((line) => {
        assert.ok(Theory.plan(line, color, lang), `${line.name} ${lang}`);
        const reasons = line.sans.map((san, ply) => ((ply % 2 === 0) === (color === "w") ? Theory.why(line.sans.slice(0, ply + 1), color, lang, family) : "")).filter(Boolean);
        assert.ok(reasons.length >= 3, `${line.name} ${lang}: ${reasons.length} reasons`);
        reasons.concat(Theory.about(family, color, lang), Theory.plan(line, color, lang)).forEach((text) => {
          assert.ok(!/[[\]]/.test(text), text);
          if (lang === "es") assert.ok(!/\b[QBN][a-h]?x?[a-h][1-8]/.test(text), text);
        });
      });
    });
  });
  const line = lineOf(SCOTCH);
  assert.strictEqual(Theory.why(["e4", "e5", "Nf3", "Nc6", "d4"], "b", "es"), "", "not a move of that side");
  assert.strictEqual(Theory.plan(line, "w", "es") === Theory.plan(line, "w", "en"), false);
  const far = Theory.search("zukertort", "b", 1).lines[0];
  assert.deepStrictEqual([Theory.plan(far, "b", "es"), Theory.about("Nope", "w", "es")], ["", ""]);
});

test("the ideas: the checker catches a move that is not marked, one that differs between languages, and a reason for a rival's move", () => {
  const { files, read } = require(path.join(repoRoot, "scripts/lib/ideas.js"));
  const good = JSON.parse(fs.readFileSync(files().find((file) => file.endsWith("w-scotch-game.json")), "utf8"));
  const file = path.join(require("os").tmpdir(), `ideas-${process.pid}.json`);
  const problemsOf = (change) => {
    const copy = JSON.parse(JSON.stringify(good));
    change(copy);
    fs.writeFileSync(file, JSON.stringify(copy));
    return read(file).problems.join("\n");
  };
  try {
    assert.strictEqual(problemsOf(() => {}), "");
    assert.match(problemsOf((data) => { data.about.es = "Sacá el caballo con Cf3."; }), /square brackets/);
    assert.match(problemsOf((data) => { data.about = { es: "Jugá [Nf3].", en: "Play [Nc3]." }; }), /differ/);
    assert.match(problemsOf((data) => { data.why["e4 e5"] = { es: "Porque sí.", en: "Because." }; }), /not the start of a line/);
  } finally {
    fs.rmSync(file, { force: true });
  }
});

test("search: Spanish or English, without accents, the name before its variations, and only lines where that side moves", () => {
  const spanish = Theory.search("gambito de rey", "w", 5);
  const english = Theory.search("King's gambit", "w", 5);
  assert.ok(spanish.total > 20);
  assert.strictEqual(spanish.lines[0].name, "King's Gambit");
  assert.strictEqual(english.lines[0].name, "King's Gambit");
  assert.strictEqual(spanish.lines.length, 5);
  assert.ok(Theory.search("grunfeld", "b", 5).total > 0);
  assert.ok(Theory.search("C54", "w", 5).total > 0);
  assert.strictEqual(Theory.search("zzzz", "w", 5).total, 0);
  assert.strictEqual(Theory.search("  ", "w", 5).total, 0);
  assert.ok(Theory.search("e", "b", 5000).lines.every((line) => line.sans.length > 1));
});

test("a run: the right move goes on, a slip asks again, the second one shows the move, another book move is no mistake", () => {
  const line = lineOf(SCOTCH);
  const run = Theory.createRun({ line, color: "w", mode: "recall" });
  assert.strictEqual(run.shown(), null);
  assert.strictEqual(run.play("e2", "e5").kind, "illegal");
  assert.strictEqual(run.play("e2", "e4").kind, "right");
  assert.strictEqual(run.yourTurn(), false);
  assert.strictEqual(run.play("d2", "d4").kind, "illegal", "not the person's turn");
  assert.strictEqual(run.reply().san, "e5");
  const book = run.play("f2", "f4");
  assert.deepStrictEqual([book.kind, book.name], ["book", "King's Gambit"]);
  assert.strictEqual(run.ply(), 2, "the line goes on waiting");
  assert.strictEqual(run.play("g1", "f3").kind, "right");
  run.reply();
  assert.deepStrictEqual([run.play("h2", "h4").shown, run.shown()], [false, null]);
  assert.strictEqual(run.play("h2", "h4").shown, true);
  assert.deepStrictEqual(run.shown(), { from: "d2", to: "d4", san: "d4" });
  assert.strictEqual(run.play("d2", "d4").kind, "right");
  while (!run.done()) {
    if (!run.yourTurn()) run.reply();
    else {
      const move = sanToMove(line.sans[run.ply()], new Chess(run.fen()));
      run.play(Chess.indexToSquare(move.from), Chess.indexToSquare(move.to));
    }
  }
  assert.deepStrictEqual(run.result(), { own: 6, remembered: 5, clean: false });
  assert.deepStrictEqual(playAll(line, "w"), { own: 6, remembered: 6, clean: true });
  assert.deepStrictEqual(playAll(line, "b"), { own: 5, remembered: 5, clean: true });
  assert.deepStrictEqual(playAll(line, "w", { wrongAt: 0 }), { own: 6, remembered: 5, clean: false }, "a move shown is not remembered");
  const learn = Theory.createRun({ line, color: "b", mode: "learn" });
  learn.reply();
  assert.strictEqual(learn.shown().san, "e5");
  assert.strictEqual(learn.result().clean, false);
});

test("reviews: 1, 3, 7, 14, 30 days while it goes well, tomorrow after a mistake; 10 points a move, only when it was due", () => {
  const { p, clock } = profileEnv();
  const id = lineOf(SCOTCH).id;
  const clean = { own: 6, remembered: 6, clean: true };
  assert.deepStrictEqual(p.theory.counts(), { total: 0, due: 0 });
  const added = p.theory.add(id, "w");
  assert.ok(added.ok, p.lastError());
  assert.strictEqual(added.level.xp, 0, "learning with arrows pays nothing");
  assert.deepStrictEqual(p.theory.counts(), { total: 1, due: 1 });
  const midnight = (ts) => new Date(ts).setHours(0, 0, 0, 0);
  [1, 3, 7, 14, 30, 30].forEach((days, step) => {
    const saved = p.theory.record(id, "w", clean);
    assert.strictEqual(saved.xpGained, 60);
    assert.strictEqual(Math.round((midnight(saved.due) - midnight(clock.t)) / DAY), days, `review ${step + 1}`);
    assert.strictEqual(p.theory.counts().due, 0);
    const early = p.theory.record(id, "w", clean);
    assert.deepStrictEqual([early.xpGained, early.wasDue, early.due], [0, false, saved.due], "early: practice, nothing moves");
    clock.t = saved.due + 1000;
  });
  const failed = p.theory.record(id, "w", { own: 6, remembered: 4, clean: false });
  assert.strictEqual(failed.xpGained, 40);
  assert.strictEqual(Math.round((midnight(failed.due) - midnight(clock.t)) / DAY), 1);
  assert.strictEqual(p.theory.list()[0].lapses, 1);
  assert.strictEqual(p.theory.record("nope", "w", clean), false);
});

test("the two sides of a line are two reviews, and a practised day counts for the streak", () => {
  const { p, clock } = profileEnv();
  const id = lineOf(SCOTCH).id;
  p.theory.record(id, "w", { own: 6, remembered: 6, clean: true });
  p.theory.record(id, "b", { own: 5, remembered: 5, clean: true });
  assert.strictEqual(p.theory.counts().total, 2);
  clock.t += DAY;
  const next = p.theory.record(id, "w", { own: 6, remembered: 6, clean: true });
  assert.ok(next.bonusXp > 0, "the second day in a row pays the streak bonus");
  assert.strictEqual(p.theory.record(id, "b", { own: 5, remembered: 5, clean: true }).bonusXp, 0, "once a day");
});

test("positions where the person left the book: the same reviews, apart from the lines and their count", () => {
  const { p } = profileEnv();
  const id = "d_0123456789abcd";
  const saved = p.theory.record(id, "w", { own: 1, remembered: 1, clean: true });
  assert.deepStrictEqual([saved.xpGained, saved.wasDue], [10, true]);
  assert.strictEqual(p.theory.record(id, "w", { own: 1, remembered: 1, clean: true }).xpGained, 0, "again the same day: no points");
  assert.deepStrictEqual(p.theory.positions().map((entry) => [entry.lineId, entry.color, entry.box]), [[id, "w", 1]]);
  assert.deepStrictEqual([p.theory.list().length, p.theory.counts().total], [0, 0]);
});

test("bookMove: the name of the position, or of the line that goes on through those moves, and how many go through it", () => {
  const fenAfter = (moves) => {
    const chess = new Chess();
    moves.forEach((san) => chess.makeMove(sanToMove(san, chess)));
    return chess.fen();
  };
  const book = (moves) => Theory.bookMove(moves.split(" "), fenAfter(moves.split(" ")));
  const name = (moves) => (book(moves) || { name: null }).name;
  assert.ok(book("e4 e5 Nf3 Nc6").lines > book("e4 e5 Nf3 Nf6").lines && book("e4 e5 Nf3 Nf6").lines > book("e4 e5 Nf3 f6").lines, "the main moves come first");
  assert.strictEqual(name("e4 e5 f4"), "King's Gambit");
  assert.strictEqual(name("e4 e5 Nf3 h5"), null);
  const long = lineOf(SCOTCH);
  long.sans.forEach((san, i) => assert.ok(name(long.sans.slice(0, i + 1).join(" ")), `${i}`));
});

test("taken out: it does not come back from an older copy; the export carries the reviews", () => {
  const one = profileEnv();
  const id = lineOf(SCOTCH).id;
  one.p.theory.record(id, "w", { own: 6, remembered: 6, clean: true });
  const older = one.p.exportJSON();
  const two = profileEnv();
  assert.ok(two.p.importJSON(older).ok);
  const copy = two.p.list().find((profile) => two.p.theory.list(profile.id).length);
  assert.strictEqual(two.p.theory.list(copy.id)[0].box, 1);
  one.clock.t += 1000;
  assert.strictEqual(one.p.theory.remove(id, "w"), true);
  assert.strictEqual(one.p.theory.counts().total, 0);
  assert.ok(one.p.importJSON(older).ok);
  assert.strictEqual(one.p.theory.counts().total, 0);
  one.clock.t += 1000;
  one.p.theory.add(id, "w");
  assert.strictEqual(one.p.theory.list()[0].box, 1, "learned again: it keeps what it had");
});

test("damaged data: junk lines are dropped, dates and boxes stay in range", () => {
  const { sanitizeData, trustedCtx } = Profile.internals;
  const id = `w:${lineOf(SCOTCH).id}`;
  const good = { id, box: 99, due: T0 + 9000 * DAY, createdAt: T0 + 5, updatedAt: T0 };
  const data = sanitizeData({ v: 1, theory: [good, good, null, { id: "x" }, { id, box: 1 }, { id: "w:t_zz", updatedAt: T0 }] }, trustedCtx(T0, () => "x"));
  assert.strictEqual(data.theory.length, 1);
  assert.strictEqual(data.theory[0].box, 5);
  assert.ok(data.theory[0].due < T0 + 400 * DAY);
  assert.strictEqual(data.theory[0].createdAt, T0);
});

test("the screen: the same texts in both languages, and calendar days until a line comes back", () => {
  const { TEXT, helpers } = Ludus.Screens.theory;
  assert.deepStrictEqual(Object.keys(TEXT.es).sort(), Object.keys(TEXT.en).sort());
  const evening = new Date(2026, 2, 2, 23, 0, 0).getTime();
  assert.strictEqual(helpers.daysUntil(new Date(2026, 2, 3, 0, 0, 0).getTime(), evening), 1);
  assert.strictEqual(helpers.daysUntil(evening - 1, evening), 0);
});

test("duel: playable positions, from different openings, with every theory move of the position accepted", () => {
  const all = Theory.duelPositions(10000);
  assert.ok(all.length > 300, String(all.length));
  assert.strictEqual(new Set(all.map((position) => position.id)).size, all.length);
  all.forEach((position) => {
    const chess = new Chess(position.fen);
    const legal = chess.generateMoves().map((move) => Chess.indexToSquare(move.from) + Chess.indexToSquare(move.to));
    assert.ok(position.theory.ucis.includes(position.gameMoveUci) && position.theory.ucis.every((uci) => legal.includes(uci.slice(0, 4))), position.fen);
    assert.ok(legal.length >= 2, `a forced move is no question: ${position.fen}`);
    assert.strictEqual(chess.turn, position.theory.color);
    assert.ok(Theory.why(position.theory.sans, position.theory.color, "es", position.theory.family), "the idea is written");
    assert.ok(position.meta.moveNumber >= 3 && position.source === "opening");
    assert.strictEqual(position.theory.sans[position.theory.sans.length - 1], position.gameMoveSan);
  });
  // After 1.e4 e5 2.Nf3 Nc6 the Italian, the Spanish, the Scotch and the Four Knights are all theory.
  const four = all.find((position) => position.theory.sans.slice(0, -1).join(" ") === "e4 e5 Nf3 Nc6");
  ["f1c4", "f1b5", "d2d4", "b1c3"].forEach((uci) => assert.ok(four.theory.ucis.includes(uci), uci));
  // Also the moves that only the lines for the other colour play, but not the replies those lines punish.
  const after = (moves) => all.find((position) => position.theory.sans.slice(0, -1).join(" ") === moves).theory.ucis;
  assert.ok(after("d4 Nf6 c4 e6 g3").includes("d7d5"), "the Catalan");
  assert.ok(after("e4 e6 d4 d5").includes("b1d2"), "the Tarrasch");
  assert.ok(!after("e4 e5 Nf3 Nc6 Bc4").includes("h7h6"));
  const ten = Theory.duelPositions(10);
  assert.strictEqual(new Set(ten.map((position) => `${position.theory.color}${position.theory.family}`)).size, 10);
  const next = Theory.duelPositions(10, { exclude: ten.map((position) => position.id) });
  assert.ok(next.length === 10 && next.every((position) => !ten.some((other) => other.id === position.id)));
  const later = ten.map((position) => position.fen);
  const fresh = Theory.duelPositions(all.length - 10, { later });
  assert.ok(fresh.length === all.length - 10 && !fresh.some((position) => later.includes(position.fen)), "what was seen waits");
  assert.deepStrictEqual(Theory.duelPositions(all.length - 7, { later }).slice(-3).map((position) => position.fen), later.slice(0, 3), "the oldest first");
});

test("a translated language: the ideas with its letters, and the search by its names", () => {
  const { i18n } = Ludus;
  const [key, ideas] = Object.entries(Ludus.IdeasData.openings)[0];
  const [color, family] = [key.slice(0, 1), key.slice(2)];
  globalThis.LUDUS_LANG = { ru: { ui: {}, data: { [ideas.about[1]]: "Белые играют [Nf3] и [Kf1]." }, openings: { families: { "Sicilian Defense": "Сицилианская защита" }, parts: {} } } };
  try {
    assert.strictEqual(Theory.about(family, color, "ru"), "Белые играют Кf3 и Крf1.");
    assert.ok(!/[[\]]/.test(Theory.about(family, color, "fr")), "English without a translation");
    i18n.setLanguage("ru", { persist: false });
    assert.ok(Theory.search("сицилианская", "b", 5).total > 0);
    assert.ok(Theory.search("sicilian", "b", 5).total > 0);
  } finally {
    i18n.setLanguage("es", { persist: false });
    delete globalThis.LUDUS_LANG;
  }
  assert.strictEqual(Theory.search("сицилианская", "b", 5).total, 0);
});

(async () => {
  await Theory.load();
  for (const { name, fn } of tests) {
    try {
      await fn();
    } catch (error) {
      console.error(`FAIL ${name}`);
      throw error;
    }
  }
  console.log(`theory.test.js: ${tests.length} tests passed`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
