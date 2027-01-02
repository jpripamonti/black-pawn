// Ludus.Recent: mistakes of well-known players in the games they have just played. The games come from the public Chess.com
// API and the engine of the page looks for the positions, so it takes a while and needs a connection; the saved ones are in
// js/daily.js. What makes a position worth playing is decided here for both: scripts/build-daily.js uses searchGame too.
//
//   Ludus.Recent.find({ accounts, count, analyze, fetch, signal, onProgress }) -> Promise<entry[]>, newest game first for each
//       account. One account: up to `count` positions of theirs. Several: one of each until there are `count`.
//       onProgress({ account, found }) each time something changes. Rejects with an Error whose code is "offline" (no answer).
//   Ludus.Recent.searchGame(analyze, game, depth) -> the first position of a game that suits, or null
//   analyze(fen, depth, multiPv) -> Promise<[{ type: "cp" | "mate", value, pv: [uci] }]>, from the side to move
//   entry = { player, year, speed, url, endTime, fen, uci, score, lines }: what data/daily/positions.json holds, plus endTime
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Recent = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const API = "https://api.chess.com/pub/player/";
  const FETCH_TIMEOUT_MS = 30000;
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
  const LINES = 6;
  const PV_PLIES = 6;
  const VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  const DEPTH = { scan: 8, check: 11, final: 14 }; // on the person's device; the saved ones are searched deeper
  const GAMES_EACH = 25; // games of one player before going on to the next, when there are several
  const GAMES_ONE = 120;
  const RECENT_MS = 45 * 86400000; // several players: whoever has not played for longer is left out

  const L = () => root.Ludus;
  const scoreOf = (line) => L().Scoring.encodeScore({ type: line.type, value: line.value });
  const winPct = (score) => L().Scoring.winPercent(score);

  // ---------- Is there a mistake worth playing in this game? ----------

  function replay(pgn) {
    const { Chess, sanToMove, moveToUci } = L().chess;
    const body = String(pgn).split("\n\n").slice(1).join(" ");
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
    const chess = new (L().chess.Chess)(fen);
    chess.makeMove(L().chess.uciToMove(uci, chess));
    return chess;
  }

  // Pawns won by the captures on a square when both sides take back with the cheapest piece.
  function seeGain(chess, square, guard = 0) {
    if (guard > 12) return 0;
    const captures = chess.generateMoves()
      .filter((move) => move.to === square && (move.capture || move.enPassant))
      .sort((a, b) => VALUE[a.piece.toUpperCase()] - VALUE[b.piece.toUpperCase()]);
    if (!captures.length) return 0;
    const victim = chess.board[square];
    if (victim && victim.toUpperCase() === "K") return 0;
    const next = chess.clone();
    next.makeMove(captures[0]);
    return Math.max(0, (victim ? VALUE[victim.toUpperCase()] : 1) - seeGain(next, square, guard + 1));
  }

  // Pawns the reply wins on the spot, less what the move itself had just taken.
  function hangs(fen, uci, replyUci) {
    const { Chess, uciToMove } = L().chess;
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
  async function examine(analyze, fen, uci, depth) {
    const lines = await analyze(fen, depth, LINES);
    const [reply] = await analyze(afterMove(fen, uci).fen(), depth, 1);
    if (lines.length < GOOD_MIN + 1 || !reply) return null;
    const best = scoreOf(lines[0]);
    const played = -scoreOf(reply);
    const win = winPct(best);
    if (lines[0].type === "mate" || win < WIN_MIN || win > WIN_MAX || win - winPct(played) < MIN_LOSS) return null;
    if (reply.type === "mate" && Math.abs(reply.value) <= 1) return null;
    const good = lines.filter((line) => win - winPct(scoreOf(line)) <= GOOD_WITHIN);
    if (good.length < GOOD_MIN || good.length > GOOD_MAX || good.some((line) => line.pv[0] === uci)) return null;
    if (hangs(fen, uci, reply.pv[0]) >= MAX_HANG) return null;
    return { fen, uci, score: played, lines: lines.map((line) => [scoreOf(line), line.pv.slice(0, PV_PLIES).join(" ")]) };
  }

  async function searchGame(analyze, game, depth) {
    const plies = replay(game.pgn);
    let before = null;
    for (let i = FIRST_PLY; i < Math.min(plies.length, LAST_PLY); i += 1) {
      const [line] = await analyze(plies[i].fen, depth.scan, 1);
      if (!line) return null;
      const now = scoreOf(line);
      const move = plies[i - 1];
      const mover = i % 2 ? "w" : "b";
      if (before !== null && mover === game.side && move.clock >= MIN_CLOCK && winPct(before) >= WIN_MIN && winPct(before) <= WIN_MAX + 3
        && winPct(before) - winPct(-now) >= MIN_LOSS && await examine(analyze, move.fen, move.uci, depth.check)) {
        const found = await examine(analyze, move.fen, move.uci, depth.final);
        if (found) return { player: game.account, year: game.year, speed: game.speed, url: game.url, ...found };
      }
      before = now;
    }
    return null;
  }

  // ---------- The games ----------

  // A game of the Chess.com API as searchGame wants it, or null when it does not suit.
  function gameOf(raw, account, speeds) {
    if (!raw || raw.rules !== "chess" || !raw.rated || !raw.pgn || !speeds.includes(raw.time_class)) return null;
    if (!raw.white || !raw.black || Math.abs(raw.white.rating - raw.black.rating) > MAX_RATING_GAP) return null;
    return {
      account,
      side: String(raw.white.username).toLowerCase() === account ? "w" : "b",
      url: raw.url,
      speed: raw.time_class,
      year: new Date(raw.end_time * 1000).getUTCFullYear(),
      endTime: raw.end_time,
      pgn: raw.pgn,
    };
  }

  const failure = (code) => Object.assign(new Error(`Recent: ${code}`), { code });

  async function getJson(url, fetchIt, signal) {
    const controller = new AbortController();
    const stop = () => controller.abort();
    const timer = setTimeout(stop, FETCH_TIMEOUT_MS);
    if (signal) signal.addEventListener("abort", stop);
    try {
      const response = await fetchIt(url, { signal: controller.signal });
      if (!response.ok) throw failure("offline");
      return await response.json();
    } catch (error) {
      throw failure(signal && signal.aborted ? "cancelled" : "offline");
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", stop);
    }
  }

  // The newest games of a player, from the last month they played and, when it holds too few, the one before.
  async function latestGames(account, wanted, fetchIt, signal) {
    const list = await getJson(`${API}${account}/games/archives`, fetchIt, signal);
    const months = (Array.isArray(list.archives) ? list.archives : []).map((url) => /\/games\/(\d{4}\/\d{2})$/.exec(String(url))).filter(Boolean).map((match) => match[1]).sort();
    const games = [];
    for (const month of months.slice(-2).reverse()) {
      const archive = await getJson(`${API}${account}/games/${month}`, fetchIt, signal);
      games.push(...(Array.isArray(archive.games) ? archive.games : []).map((raw) => gameOf(raw, account, ["blitz", "rapid", "bullet"])).filter(Boolean));
      if (games.length >= wanted) break;
    }
    return games.sort((a, b) => b.endTime - a.endTime).slice(0, wanted);
  }

  async function find({ accounts, count, analyze, fetch: fetchIt, signal, onProgress, known }) {
    const found = [];
    const skip = new Set(known || []);
    const one = accounts.length === 1;
    const over = () => Boolean(signal && signal.aborted) || found.length >= count;
    const tell = (account) => { if (onProgress) onProgress({ account, found: found.slice() }); };
    const get = fetchIt || root.fetch.bind(root);
    let answered = false;
    for (const account of accounts) {
      if (over()) break;
      tell(account);
      let games = [];
      try {
        games = await latestGames(account, one ? GAMES_ONE : GAMES_EACH, get, signal);
        answered = true;
        if (!one) games = games.filter((game) => Date.now() - game.endTime * 1000 < RECENT_MS);
      } catch (error) {
        if (error.code === "cancelled") break;
        // Nobody answers: there is no point in asking for the other players.
        if (one || !answered) throw error;
      }
      for (const game of games) {
        if (over()) break;
        const entry = await searchGame(analyze, game, DEPTH);
        if (!entry || skip.has(entry.fen) || (signal && signal.aborted)) continue;
        skip.add(entry.fen);
        found.push({ ...entry, endTime: game.endTime });
        tell(account);
        if (!one) break;
      }
    }
    return found;
  }

  return { DEPTH, GOOD_MIN, replay, gameOf, searchGame, latestGames, find };
});
