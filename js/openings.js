// Ludus.Openings: the names of the openings (the Lichess "chess-openings" dataset, CC0, bundled in
// js/data/openings.data.js by scripts/build-openings.js) and what a game did with them.
//
//   Ludus.Openings.load()                 lazy, idempotent -> Promise<void> (the data file is ~275 KB)
//   Ludus.Openings.isLoaded()             -> boolean
//   Ludus.Openings.positionKey(fen)       board, side, castling and en passant (only when a capture en passant is
//                                         possible), so transpositions and move counters do not matter
//   Ludus.Openings.keyHash(key)           the short hash the data file stores per position
//   Ludus.Openings.entry(fen)             -> null (not a book position) | { named, eco, name, family }
//   Ludus.Openings.familyOf(name)         "Italian Game: Giuoco Piano" -> "Italian Game"
//   Ludus.Openings.displayName(name, lang) the name as the person reads it ("Defensa Siciliana: Variante Najdorf"); what
//                                         has no name in it stays English. Only for the screen: the English name is
//                                         the key everywhere (groups, the training focus, positions)
//   Ludus.Openings.classifyGame(game)     game = { startFen?, sanMoves } -> null (not from the initial position, or
//                                         nothing named) | { eco, name, family, ply, leftPly, leftBy }: the deepest named
//                                         position the game reached in its first MAX_SCAN_PLY plies (ply = 0-based
//                                         index of the move that reached it), and the move that left the book for
//                                         good, when the book had a move to play there: left = null | { ply, by: "w"|"b",
//                                         fen (before it), san, uci }. null too when the list just ends (it is a list of
//                                         named lines, not all theory). A detour that comes back by another move order
//                                         did not leave it.
//   Ludus.Openings.continuations(fen)     -> [{ uci, san, eco, name, family }]: every legal move that stays in the book
//   Ludus.Openings.departures(games)      the positions where the person left the book themself, each once with every game
//                                         it happened in (below)
//   Ludus.Openings.names()                -> [{ eco, family, name }] in dataset order (js/theory.js joins them with the moves)
//   Ludus.Openings.groupByFamily(games)   -> per family and colour: games, results, where the person left the book
//
// Everything but load() is synchronous and returns null / [] until the data is loaded. Pure logic: no DOM access.
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Openings = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const DATA_PATH = "js/data/openings.data.js";
  const DATA_VERSION = 1;
  // Longer than the longest line of the dataset (36 plies, held by a test): after that a book position is a coincidence.
  const MAX_SCAN_PLY = 40;

  let prepared = null;
  let loadPromise = null;

  function chessApi() {
    const api = root.Ludus && root.Ludus.chess;
    if (!api || !api.Chess) throw new Error("Ludus.Openings needs Ludus.chess (load js/chess.js first)");
    return api;
  }

  function hashString(text) {
    const util = root.Ludus && root.Ludus.util;
    return util.hashString(text);
  }

  // The en passant square counts only when a pawn of the side to move stands beside the pawn that just moved
  // (chess.js writes it after every double step): otherwise 1.d4 Nf6 2.c4 and 1.c4 Nf6 2.d4 would differ.
  function positionKey(fen) {
    const parts = String(fen || "").trim().split(/\s+/);
    if (parts.length < 4) return "";
    let ep = parts[3];
    if (ep !== "-") {
      const file = ep.charCodeAt(0) - 97;
      const rank = Number(ep[1]);
      const side = parts[1];
      // The pawn that can capture stands on the rank of the pawn that moved: rank 5 for White, rank 4 for Black.
      const pawnRank = side === "w" ? 5 : 4;
      const pawn = side === "w" ? "P" : "p";
      const rows = parts[0].split("/");
      const row = rows[8 - pawnRank] || "";
      const cells = [];
      for (const ch of row) {
        if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i += 1) cells.push("");
        else cells.push(ch);
      }
      const capturer = (file > 0 && cells[file - 1] === pawn) || (file < 7 && cells[file + 1] === pawn);
      if (!(rank === 3 || rank === 6) || !capturer) ep = "-";
    }
    return `${parts[0]} ${parts[1]} ${parts[2]} ${ep}`;
  }

  // 40 bits of the app's string hash, in base 36 (8 characters at most): ~8,000 book positions against a game's
  // ~40 lookups give a false match about once in 3,000 years of daily play.
  function keyHash(key) {
    const hex = hashString(key);
    return parseInt(hex.slice(-10), 16).toString(36);
  }

  function familyOf(name) {
    const text = String(name || "");
    const cut = text.indexOf(":");
    return (cut === -1 ? text : text.slice(0, cut)).trim();
  }

  // lang: any of the app's (default: the page language). A piece without a name in it stays in English; the moves inside a
  // name ("with Nf3") follow the notation setting.
  function displayName(name, lang) {
    const text = String(name || "");
    const i18n = root.Ludus && root.Ludus.i18n;
    const language = lang || (i18n && typeof i18n.lang === "function" ? i18n.lang() : "en");
    const data = rawData();
    const translated = Boolean(i18n && Array.isArray(i18n.supported) && i18n.supported.includes(language) && !i18n.sources.includes(language));
    const names = translated ? i18n.openingNames(language) || { families: {}, parts: {} } : language === "es" && data ? data.es : null;
    if (!names) return text;
    const pick = (table, key) => (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key);
    const family = familyOf(text);
    const rest = text.slice(family.length).replace(/^\s*:\s*/, "");
    const familyName = pick(names.families, family);
    const shown = rest ? `${familyName}${language === "fr" ? "\u00a0" : ""}: ${rest.split(", ").map((part) => pick(names.parts, part)).join(", ")}` : familyName;
    const chess = root.Ludus.chess;
    if (!chess || typeof chess.localizeSan !== "function") return shown;
    return shown.replace(/\b[KQRBN][a-h1-8]?x?[a-h][1-8]/g, (san) => chess.localizeSan(san, language));
  }

  function rawData() {
    const data = root.Ludus && root.Ludus.OpeningsData;
    return data && data.v === DATA_VERSION && typeof data.positions === "string" ? data : null;
  }

  function prepare() {
    if (prepared) return prepared;
    const data = rawData();
    if (!data) return null;
    const families = Array.isArray(data.families) ? data.families : [];
    const names = String(data.names || "").split("\n").map((line) => {
      const [eco, familyIndex, rest] = line.split("\t");
      const family = families[Number(familyIndex)] || "";
      return { eco: eco || "", family, name: rest ? `${family}: ${rest}` : family };
    });
    const positions = new Map();
    String(data.positions).split(" ").forEach((token) => {
      if (!token) return;
      const dot = token.indexOf(".");
      if (dot === -1) positions.set(token, -1);
      else positions.set(token.slice(0, dot), parseInt(token.slice(dot + 1), 36));
    });
    prepared = { names, positions, count: names.length };
    return prepared;
  }

  function load() {
    if (prepare()) return Promise.resolve();
    if (loadPromise) return loadPromise;
    const util = root.Ludus && root.Ludus.util;
    let attempt;
    if (typeof require === "function" && !(root.document && util && typeof util.loadScript === "function")) {
      // Node (tests, build tooling): the data file is a plain script.
      attempt = new Promise((resolve, reject) => {
        try {
          require("./data/openings.data.js");
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    } else if (util && typeof util.loadScript === "function") {
      attempt = util.loadScript(DATA_PATH);
    } else {
      attempt = Promise.reject(new Error("Openings.load: no way to load the data file"));
    }
    loadPromise = attempt.then(() => {
      if (!prepare()) throw new Error("Openings.load: data file loaded but it is empty or from another version");
    }).catch((error) => {
      loadPromise = null; // a later call retries (offline, flaky network)
      throw error;
    });
    return loadPromise;
  }

  function isLoaded() {
    return Boolean(prepare());
  }

  function entryForKey(key) {
    const data = prepare();
    if (!data || !key) return null;
    const hash = keyHash(key);
    if (!data.positions.has(hash)) return null;
    const index = data.positions.get(hash);
    const named = index >= 0 ? data.names[index] : null;
    return named
      ? { named: true, eco: named.eco, name: named.name, family: named.family }
      : { named: false, eco: "", name: "", family: "" };
  }

  function entry(fen) {
    return entryForKey(positionKey(fen));
  }

  function isStandardStart(fen) {
    const { Chess } = chessApi();
    return !fen || positionKey(fen) === positionKey(Chess.START_FEN);
  }

  function classifyGame(game) {
    if (!prepare() || !game || !Array.isArray(game.sanMoves)) return null;
    if (!isStandardStart(game.startFen)) return null;
    const { Chess, sanToMove, moveToSan, moveToUci } = chessApi();
    const chess = new Chess();
    let deepest = null;
    let out = null; // the first move out of the book since the last book position
    const limit = Math.min(game.sanMoves.length, MAX_SCAN_PLY);
    for (let ply = 0; ply < limit; ply += 1) {
      const move = sanToMove(game.sanMoves[ply], chess);
      if (!move) break;
      const before = out ? null : { ply, by: chess.turn, fen: chess.fen(), san: moveToSan(chess, move), uci: moveToUci(move) };
      chess.makeMove(move);
      const found = entry(chess.fen());
      if (!found) {
        out = out || before;
        continue;
      }
      out = null;
      if (found.named) deepest = { eco: found.eco, name: found.name, family: found.family, ply };
    }
    if (!deepest) return null;
    return Object.assign(deepest, { left: out && continuations(out.fen).length ? out : null });
  }

  // The legal moves that keep the position in the book, the named ones first.
  function continuations(fen) {
    if (!prepare() || !fen) return [];
    const { Chess, moveToUci, moveToSan } = chessApi();
    let chess;
    try {
      chess = new Chess(fen);
    } catch (error) {
      return [];
    }
    const out = [];
    chess.generateMoves().forEach((move) => {
      const next = chess.clone();
      next.makeMove(move);
      const found = entry(next.fen());
      if (!found) return;
      out.push({ uci: moveToUci(move), san: moveToSan(chess, move), eco: found.eco, name: found.name, family: found.family });
    });
    out.sort((a, b) => (Number(Boolean(b.name)) - Number(Boolean(a.name))) || (a.san < b.san ? -1 : a.san > b.san ? 1 : 0));
    return out;
  }

  const leftByPlayer = (game) => Boolean(game.opening && game.opening.left && game.opening.left.by === game.color);

  // games: [{ color: "w"|"b", result: "win"|"draw"|"loss"|null, opening: classifyGame(...)|null }]
  // -> [{ family, color, games, wins, draws, losses, leftByMe, leftByThem, leftMove (the move number where the person left
  //       it most often, 0: never), variations: [{ name, eco, games }] }], most played first.
  function groupByFamily(games) {
    const groups = new Map();
    (Array.isArray(games) ? games : []).forEach((game) => {
      if (!game || !game.opening || (game.color !== "w" && game.color !== "b")) return;
      const { family, name, eco, left } = game.opening;
      const id = `${game.color}|${family}`;
      if (!groups.has(id)) groups.set(id, { family, color: game.color, games: 0, wins: 0, draws: 0, losses: 0, leftByMe: 0, leftByThem: 0, moves: new Map(), names: new Map() });
      const group = groups.get(id);
      group.games += 1;
      if (game.result === "win") group.wins += 1;
      else if (game.result === "draw") group.draws += 1;
      else if (game.result === "loss") group.losses += 1;
      if (leftByPlayer(game)) {
        const move = Math.floor(left.ply / 2) + 1;
        group.leftByMe += 1;
        group.moves.set(move, (group.moves.get(move) || 0) + 1);
      } else if (left) {
        group.leftByThem += 1;
      }
      const variation = group.names.get(name) || { name, eco: eco || "", games: 0 };
      variation.games += 1;
      group.names.set(name, variation);
    });
    return Array.from(groups.values()).map(({ moves, names, ...group }) => Object.assign(group, {
      // The earlier move on a tie.
      leftMove: Array.from(moves).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([move]) => move)[0] || 0,
      variations: Array.from(names.values()).sort((a, b) => b.games - a.games || (a.name < b.name ? -1 : 1)),
    })).sort((a, b) => b.games - a.games || (a.family < b.family ? -1 : a.family > b.family ? 1 : 0));
  }

  // games: the same, each with sanMoves and what the caller wants to know about it later.
  // -> [{ id, color, fen, sans (the moves before it), family, name, games: [{ san, uci, game }] }]: a position the person left
  // the book from in several games is one, with the ones that happened most first. id = "d_" + a hash of the position.
  function departures(games) {
    const found = new Map();
    (Array.isArray(games) ? games : []).forEach((game) => {
      if (!game || !leftByPlayer(game)) return;
      const { left, family, name } = game.opening;
      const id = `d_${hashString(positionKey(left.fen))}`;
      if (!found.has(id)) found.set(id, { id, color: game.color, fen: left.fen, sans: game.sanMoves.slice(0, left.ply), family, name, games: [] });
      found.get(id).games.push({ san: left.san, uci: left.uci, game });
    });
    return Array.from(found.values()).sort((a, b) => b.games.length - a.games.length || a.sans.length - b.sans.length || (a.id < b.id ? -1 : 1));
  }

  return {
    MAX_SCAN_PLY,
    DATA_VERSION,
    load,
    isLoaded,
    positionKey,
    keyHash,
    familyOf,
    displayName,
    entry,
    classifyGame,
    continuations,
    groupByFamily,
    departures,
    count: () => (prepare() ? prepare().count : 0),
    names: () => (prepare() ? prepare().names : []),
  };
});
