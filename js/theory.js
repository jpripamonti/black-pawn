// Ludus.Theory: opening theory to learn by heart. The lines are the ones of the Lichess "chess-openings" dataset (CC0)
// and a few of our own (data/openings/own.tsv):
// their names come from js/data/openings.data.js and their moves from js/data/theory.data.js, both written by
// scripts/build-openings.js. The ideas behind the short list are the app's own words (js/data/ideas.data.js).
//
//   Ludus.Theory.load()                    lazy, idempotent -> Promise<void> (the data files); the rest is synchronous
//                                          and gives null / [] until then
//   Ludus.Theory.count()                   how many lines there are
//   Ludus.Theory.line(id | index)          -> null | { id, index, eco, name, family, sans }
//                                          id = "t_" + a hash of the moves: it survives a new version of the dataset
//   Ludus.Theory.featured(color)           -> [{ family, color, lines, against }], the short list of data/openings/theory.json;
//                                          against: the other side chooses that opening
//   Ludus.Theory.about(family, color, lang)   what each side wants in an opening of the short list
//   Ludus.Theory.plan(line, color, lang)      what to do where that line ends
//   Ludus.Theory.why(sans, color, lang, family)   the reason of the last of those moves, one of that side; the words of `family`
//                                          first. The three give "" when nothing is written, and name moves as the person reads them
//   Ludus.Theory.ownMoves(line, color)     how many of its moves that side plays
//   Ludus.Theory.search(text, color, max)  -> { total, lines }: every word in the English or the Spanish name (or the ECO
//                                          code), accents and case ignored; only lines where that side has a move
//   Ludus.Theory.movesText(sans, lang)     "1.e4 e5 2.Cf3" with the piece letters the person reads
//   Ludus.Theory.bookMove(sans, fen)       the move that ends `sans` and reaches `fen` -> null (not in the book) |
//                                          { name ("" without one), lines (how many lines go through it) }
//   Ludus.Theory.duelPositions(count, { exclude, later, random })   positions of the short list for a duel (Position of docs/ARCHITECTURE.md
//                                          section 9, source "opening"), each from another opening while there are any left, in no
//                                          fixed order; `exclude`: ids not to repeat. position.theory = { sans, color, family,
//                                          ucis }: `ucis` are all the moves the short list plays there, each worth full points
//   Ludus.Theory.createRun({ line, color, mode })   one pass over a line, no DOM (see below)
//
// A run: mode "learn" shows every move of the person's side before it is played; "recall" asks for it.
//   run.fen() run.ply() run.done() run.yourTurn() run.lastMove()
//   run.shown()      -> null | { from, to, san }: the move on show (always in "learn"; in "recall" after SHOW_AFTER
//                       mistakes or reveal())
//   run.reply()      plays the other side's move -> { from, to, san, move } | null
//   run.play(from, to) -> { kind: "right", san, move }
//                      | { kind: "book", san, name }   another move of the dataset: not a mistake, the line goes on waiting
//                      | { kind: "wrong", san, shown } a mistake; `shown`: the line's move is now on show
//                      | { kind: "illegal" }
//   run.reveal()     shows the move; it counts as not remembered
//   run.result()     -> { own, remembered, clean }: moves of the person's side, the ones right at the first try, all of them
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Theory = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const DATA_PATH = "js/data/theory.data.js";
  const IDEAS_PATH = "js/data/ideas.data.js";
  const DATA_VERSION = 1;
  const DUEL_FROM_PLY = 4; // a duel asks from the third move on
  const SHOW_AFTER = 2; // mistakes on one move before the line's move is shown

  let prepared = null;
  let loadPromise = null;

  const L = () => root.Ludus || {};

  function prepare() {
    if (prepared) return prepared;
    const data = L().TheoryData;
    const openings = L().Openings;
    if (!data || data.v !== DATA_VERSION || !openings || !openings.isLoaded()) return null;
    const names = openings.names();
    let previous = [];
    const lines = data.moves.split("\n").map((row, index) => {
      const [shared, rest] = row.split("\t");
      const sans = previous.slice(0, parseInt(shared, 36)).concat(rest ? rest.split(" ") : []);
      previous = sans;
      return { id: `t_${L().util.hashString(sans.join(" "))}`, index, eco: names[index].eco, name: names[index].name, family: names[index].family, sans };
    });
    if (lines.length !== names.length) return null; // files of two different builds
    prepared = { lines, byId: new Map(lines.map((line) => [line.id, line])), featured: data.featured, search: null };
    return prepared;
  }

  function loadData() {
    if (root.document && L().util && typeof L().util.loadScript === "function") {
      return Promise.all([
        L().TheoryData ? null : L().util.loadScript(DATA_PATH),
        // The lines can be learned without their ideas.
        L().IdeasData ? null : L().util.loadScript(IDEAS_PATH).catch((error) => root.console.error("[Ludus.Theory] the ideas could not be loaded", error)),
      ]);
    }
    return new Promise((resolve) => {
      if (!L().TheoryData) require("./data/theory.data.js"); // Node: tests and tools
      if (!L().IdeasData) require("./data/ideas.data.js");
      resolve();
    });
  }

  function load() {
    if (prepare()) return Promise.resolve();
    if (!loadPromise) {
      loadPromise = Promise.all([L().Openings.load(), loadData()]).then(() => {
        if (!prepare()) throw new Error("Theory.load: the data files are empty or from different versions");
      }).catch((error) => {
        loadPromise = null; // a later call tries again
        throw error;
      });
    }
    return loadPromise;
  }

  function line(key) {
    const data = prepare();
    if (!data) return null;
    return (typeof key === "number" ? data.lines[key] : data.byId.get(key)) || null;
  }

  function ownMoves(item, color) {
    return color === "b" ? Math.floor(item.sans.length / 2) : Math.ceil(item.sans.length / 2);
  }

  function featured(color) {
    const data = prepare();
    if (!data) return [];
    return data.featured
      .filter((entry) => !color || entry[1] === color)
      .map(([family, side, indexes, against]) => ({ family, color: side, against: Boolean(against), lines: indexes.map((index) => data.lines[index]) }));
  }

  // ---------- Ideas ----------

  const ideasOf = (family, color) => (L().IdeasData && L().IdeasData.openings[`${color}:${family}`]) || null;

  // A text is [es, en]; a move inside it is written "[Nf3]" in every language.
  function words(text, lang) {
    if (!text) return "";
    const { i18n } = L();
    const own = i18n && typeof i18n.pick === "function" && lang ? i18n.pick(text, lang) : text[lang === "en" ? 1 : 0];
    return own.replace(/\[([^\]]+)\]/g, (match, san) => L().chess.localizeSan(san, lang));
  }

  function about(family, color, lang) {
    const ideas = ideasOf(family, color);
    return ideas ? words(ideas.about, lang) : "";
  }

  // The first text that `pick` finds, in the opening asked for and then in the others of that side.
  function firstIdea(color, family, pick) {
    const all = L().IdeasData ? L().IdeasData.openings : {};
    const keys = [`${color}:${family}`].concat(Object.keys(all).filter((key) => key.startsWith(`${color}:`)));
    const key = keys.find((one) => all[one] && pick(all[one]));
    return key ? pick(all[key]) : null;
  }

  function plan(item, color, lang) {
    const moves = item.sans.join(" ");
    return words(firstIdea(color, item.family, (ideas) => ideas.plan[moves]), lang);
  }

  function why(sans, color, lang, family) {
    const moves = sans.join(" ");
    return words(firstIdea(color, family, (ideas) => ideas.why[moves]), lang);
  }

  const plain = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").toLowerCase();

  function search(text, color, max) {
    const data = prepare();
    const words = plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (!data || !words.length) return { total: 0, lines: [] };
    const { i18n, Openings } = L();
    const lang = i18n && typeof i18n.lang === "function" ? i18n.lang() : "es";
    const names = `${lang} ${Boolean(i18n && i18n.openingNames(lang))}`; // the file of the language may arrive later
    if (data.searchNames !== names) {
      // The names in English, in Spanish and in the language of the page: people know openings by any of them.
      const langs = lang === "es" || lang === "en" ? ["es"] : ["es", lang];
      data.search = data.lines.map((item) => plain([item.eco, item.name].concat(langs.map((one) => Openings.displayName(item.name, one))).join(" ")));
      data.searchNames = names;
    }
    const found = data.lines.filter((item, index) => ownMoves(item, color) > 0 && words.every((word) => data.search[index].includes(word)));
    // The line that names an opening before its variations, and the short ones first.
    found.sort((a, b) => a.name.split(/[:,]/).length - b.name.split(/[:,]/).length || a.sans.length - b.sans.length || a.index - b.index);
    return { total: found.length, lines: found.slice(0, max || 40) };
  }

  function movesText(sans, lang) {
    const { localizeSan } = L().chess;
    return sans.map((san, ply) => `${ply % 2 ? "" : `${ply / 2 + 1}.`}${localizeSan(san, lang)}`).join(" ");
  }

  // The book move that ends `sans`. Its name: the one of the position it reaches, else of the shortest dataset line that
  // starts with these very moves, else "" (lines get there only by another move order).
  function bookMove(sans, fen) {
    const here = L().Openings.entry(fen);
    if (!here || !prepare()) return null;
    const through = prepared.lines.filter((item) => item.sans.length >= sans.length && sans.every((san, i) => item.sans[i] === san));
    const shortest = through.reduce((best, item) => (best && best.sans.length <= item.sans.length ? best : item), null);
    return { name: here.named ? here.name : shortest ? shortest.name : "", lines: through.length };
  }

  // ---------- Duel ----------

  // Club replies that a line teaches how to punish: they are in the list to be answered, not to be played.
  const PUNISHED = new Set([
    "e4 e5 Nf3 Nc6 Bc4 h6",
    "e4 e5 Nf3 Nc6 Bb5 d6",
    "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4",
    "e4 d5 exd5 Qxd5 Nc3 Qd8",
  ]);

  // Every moment of the short list where the learner's side moves and there is something to know: from the third move on
  // (before that, any opening is a right answer), once per position. Every move the list plays there counts, also the ones that
  // only the lines of the other colour play. A forced move is no question. Built once.
  function duelPool() {
    const data = prepare();
    if (!data) return [];
    if (data.duel) return data.duel;
    const { Chess, sanToMove } = L().chess;
    const pool = new Map();
    const answers = new Map(); // position -> the moves of both colours' lines
    featured().forEach((entry) => entry.lines.forEach((item) => {
      const chess = new Chess();
      item.sans.forEach((san, ply) => {
        const move = sanToMove(san, chess);
        const sans = item.sans.slice(0, ply + 1);
        if (ply >= DUEL_FROM_PLY && !PUNISHED.has(sans.join(" "))) {
          const fen = chess.fen();
          const key = fen.split(" ").slice(0, 4).join(" ");
          const uci = Chess.indexToSquare(move.from) + Chess.indexToSquare(move.to) + (move.promotion ? move.promotion.toLowerCase() : "");
          const ucis = answers.get(key) || [];
          answers.set(key, ucis);
          if (!ucis.includes(uci)) ucis.push(uci);
          if (chess.turn !== entry.color || chess.generateMoves().length < 2) {
            chess.makeMove(move);
            return;
          }
          const found = pool.get(key) || { id: `opening:${L().util.hashString(key)}`, fen, ply, color: entry.color, family: "", ucis };
          pool.set(key, found);
          // The move that is told is one whose idea is written.
          if (!found.family && (!L().IdeasData || why(sans, entry.color, "en", entry.family))) Object.assign(found, { eco: item.eco, uci, san, sans, family: entry.family });
        }
        chess.makeMove(move);
      });
    }));
    data.duel = Array.from(pool.values()).filter((item) => item.family);
    return data.duel;
  }

  function duelPositions(count, options) {
    const { exclude = [], later = [], random = Math.random } = options || {};
    const lang = L().i18n && typeof L().i18n.lang === "function" ? L().i18n.lang() : "es";
    // later: FENs already seen, oldest first (Profile.seenFens()): taken in that order, only when nothing else is left.
    const rank = new Map(later.map((fen, index) => [`opening:${L().util.hashString(fen.split(" ").slice(0, 4).join(" "))}`, index]));
    const pool = duelPool().filter((item) => !exclude.includes(item.id));
    const left = pool.filter((item) => !rank.has(item.id));
    for (let i = left.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [left[i], left[j]] = [left[j], left[i]];
    }
    const picked = [];
    while (picked.length < count && left.length) {
      const seen = new Set(); // one round over the openings before any of them comes back
      for (let i = 0; i < left.length && picked.length < count;) {
        const opening = `${left[i].color}:${left[i].family}`;
        if (seen.has(opening)) {
          i += 1;
        } else {
          seen.add(opening);
          picked.push(left.splice(i, 1)[0]);
        }
      }
    }
    if (picked.length < count) {
      const seenBefore = pool.filter((item) => rank.has(item.id)).sort((a, b) => rank.get(a.id) - rank.get(b.id));
      picked.push(...seenBefore.slice(0, count - picked.length));
    }
    return picked.map((item) => ({
      id: item.id,
      fen: item.fen,
      source: "opening",
      phase: "opening",
      meta: { event: L().Openings.displayName(item.family, lang), eco: item.eco, moveNumber: Math.floor(item.ply / 2) + 1, sideToMove: item.color },
      gameMoveUci: item.uci,
      gameMoveSan: item.san,
      theory: { sans: item.sans.slice(), color: item.color, family: item.family, ucis: item.ucis.slice() },
    }));
  }

  function createRun(options) {
    const { Chess, sanToMove, moveToSan } = L().chess;
    const { line: item, color, mode } = options;
    const learn = mode === "learn";
    const chess = new Chess();
    let ply = 0;
    let last = null;
    let mistakes = 0; // on the move being asked
    let revealed = false;
    let remembered = 0;

    const square = (index) => Chess.indexToSquare(index);
    const done = () => ply >= item.sans.length;
    const yourTurn = () => !done() && chess.turn === color;
    const expected = () => sanToMove(item.sans[ply], chess);

    function advance(move) {
      const san = item.sans[ply];
      chess.makeMove(move);
      ply += 1;
      mistakes = 0;
      revealed = false;
      last = { from: square(move.from), to: square(move.to) };
      return { san, move, from: last.from, to: last.to };
    }

    return {
      fen: () => chess.fen(),
      ply: () => ply,
      done,
      yourTurn,
      lastMove: () => last,
      shown() {
        if (!yourTurn() || !(learn || revealed)) return null;
        const move = expected();
        return { from: square(move.from), to: square(move.to), san: item.sans[ply] };
      },
      reply: () => (done() || yourTurn() ? null : advance(expected())),
      play(from, to) {
        if (!yourTurn()) return { kind: "illegal" };
        const move = chess.generateMoves().find((one) => square(one.from) === from && square(one.to) === to);
        if (!move) return { kind: "illegal" };
        const wanted = expected();
        if (move.from === wanted.from && move.to === wanted.to) {
          if (!mistakes && !revealed) remembered += 1;
          return Object.assign({ kind: "right" }, advance(wanted));
        }
        const san = moveToSan(chess, move);
        const next = chess.clone();
        next.makeMove(move);
        const book = bookMove(item.sans.slice(0, ply).concat(san), next.fen());
        if (book) return { kind: "book", san, name: book.name };
        mistakes += 1;
        if (mistakes >= SHOW_AFTER) revealed = true;
        return { kind: "wrong", san, shown: learn || revealed };
      },
      reveal() {
        if (yourTurn()) revealed = true;
      },
      result() {
        const own = ownMoves(item, color);
        return { own, remembered, clean: done() && !learn && remembered === own };
      },
    };
  }

  return {
    SHOW_AFTER,
    load,
    isLoaded: () => Boolean(prepare()),
    count: () => (prepare() ? prepared.lines.length : 0),
    line,
    featured,
    about,
    plan,
    why,
    ownMoves,
    search,
    movesText,
    bookMove,
    duelPositions,
    createRun,
  };
});
