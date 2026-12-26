// Ludus.Theory: opening theory to learn by heart. The lines are the ones of the Lichess "chess-openings" dataset (CC0):
// their names come from js/data/openings.data.js and their moves from js/data/theory.data.js, both written by
// scripts/build-openings.js. The app adds no ideas or plans to them: the dataset has none.
//
//   Ludus.Theory.load()                    lazy, idempotent -> Promise<void> (both data files); the rest is synchronous
//                                          and gives null / [] until then
//   Ludus.Theory.count()                   how many lines there are
//   Ludus.Theory.line(id | index)          -> null | { id, index, eco, name, family, sans }
//                                          id = "t_" + a hash of the moves: it survives a new version of the dataset
//   Ludus.Theory.featured(color)           -> [{ family, color, lines }], the short list of data/openings/theory.json
//   Ludus.Theory.ownMoves(line, color)     how many of its moves that side plays
//   Ludus.Theory.search(text, color, max)  -> { total, lines }: every word in the English or the Spanish name (or the ECO
//                                          code), accents and case ignored; only lines where that side has a move
//   Ludus.Theory.movesText(sans, lang)     "1.e4 e5 2.Cf3" with the piece letters the person reads
//   Ludus.Theory.createRun({ line, color, mode })   one pass over a line, no DOM (see below)
//
// A run: mode "learn" shows every move of the person's side before it is played; "recall" asks for it.
//   run.fen() run.ply() run.done() run.yourTurn() run.lastMove() run.legal()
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
  const DATA_VERSION = 1;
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
    if (L().TheoryData) return Promise.resolve();
    if (root.document && L().util && typeof L().util.loadScript === "function") return L().util.loadScript(DATA_PATH);
    return new Promise((resolve) => {
      require("./data/theory.data.js"); // Node: tests and tools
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
      .map(([family, side, indexes]) => ({ family, color: side, lines: indexes.map((index) => data.lines[index]) }));
  }

  const plain = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").toLowerCase();

  function search(text, color, max) {
    const data = prepare();
    const words = plain(text).split(/[^a-z0-9]+/).filter(Boolean);
    if (!data || !words.length) return { total: 0, lines: [] };
    if (!data.search) data.search = data.lines.map((item) => plain(`${item.eco} ${item.name} ${L().Openings.displayName(item.name, "es")}`));
    const found = data.lines.filter((item, index) => ownMoves(item, color) > 0 && words.every((word) => data.search[index].includes(word)));
    // The line that names an opening before its variations, and the short ones first.
    found.sort((a, b) => a.name.split(/[:,]/).length - b.name.split(/[:,]/).length || a.sans.length - b.sans.length || a.index - b.index);
    return { total: found.length, lines: found.slice(0, max || 40) };
  }

  function movesText(sans, lang) {
    const { localizeSan } = L().chess;
    return sans.map((san, ply) => `${ply % 2 ? "" : `${ply / 2 + 1}.`}${localizeSan(san, lang)}`).join(" ");
  }

  // The name of another book move: the one of the position it reaches, else the shortest dataset line that starts with these
  // very moves, else "" (lines get there only by another move order). null: not a book move.
  function bookName(sans, fen) {
    const here = L().Openings.entry(fen);
    if (!here) return null;
    if (here.named) return here.name;
    let best = null;
    prepared.lines.forEach((item) => {
      if (item.sans.length > sans.length && (!best || item.sans.length < best.sans.length) && sans.every((san, i) => item.sans[i] === san)) best = item;
    });
    return best ? best.name : "";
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
      legal: () => (yourTurn() ? chess.generateMoves().map((move) => ({ from: square(move.from), to: square(move.to), capture: Boolean(move.capture || move.enPassant) })) : []),
      checkSquare: () => (chess.inCheck(chess.turn) ? square(chess.board.indexOf(chess.turn === "w" ? "K" : "k")) : null),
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
        const name = bookName(item.sans.slice(0, ply).concat(san), next.fen());
        if (name !== null) return { kind: "book", san, name };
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
    ownMoves,
    search,
    movesText,
    createRun,
  };
});
