# Daily challenge: data and build

Every day shows a mistake that a well-known chess streamer made in a fast Chess.com game. It is not a puzzle with one
solution: two to five moves were good, and the person has to find one of them.

| Path | What it is |
| --- | --- |
| `data/daily/positions.json` | The positions, one per line, with the address of the game. Append-only: entry 0 is the challenge of 2027-01-01, entry 1 the next day's. |
| `scripts/build-daily.js` | Finds positions and writes the data file (`--check`: fails when it is out of date; part of `npm test`). |
| `js/data/daily.data.js` | Generated, loaded when needed: `Ludus.DailyData`. |
| `js/daily.js` | `Ludus.Daily`: the position of a day, and the ones of the "Jugadores conocidos" section. |

The section "Jugadores conocidos" of the home screen plays the same list at any time, ten positions a session. It leaves the
challenges of the coming year for the end, so that nobody meets one early. Its rounds keep the source and the kind "daily"
(stored progress knows no other); only the challenge itself carries a `dailyKey`.

## Adding positions

1. Save the monthly archives of the Chess.com API (`https://api.chess.com/pub/player/<account>/games/<year>/<month>`, one
   request at a time) as `<account>-<year>-<month>.json` in a folder outside the repository. The accounts are in `PLAYERS`.
2. `node scripts/build-daily.js --find <folder> --total 365` adds that many at the end (it can be stopped and run again).
   Never reorder or delete entries: it would change the challenge of every later day.
3. `node scripts/generate-version.js`, `npm test`.

## What is accepted

Rated games against someone within 400 points, at least 20 seconds left on the clock. ReyEnigma's blitz games alone are not enough, so a few
of his bullet games are used too. Stockfish at depth 18: the best move keeps 35 to 82 % of winning chances, the move played gave up
at least 14 points, two to five moves are within 5 points of the best one, and the reply does not mate at once or win a
rook or a queen outright. One position per game.

## Names and permission

* The opponent is never named in the app ("opponent"); the address of the game stays in `positions.json` only.
* Chess.com allows its public API to be used, also commercially, by apps that say they are not affiliated with it and copy none
  of its features, designs or names (https://support.chess.com/en/articles/9650547, read on 2027-01-01): the app says so in
  Profiles and data.
* The streamers take no part in the app and no text may suggest it. Only their account name is used: no picture, no logo.
* `akaNemsko` on Chess.com is somebody else (closed for cheating): Nemo Zhou is `nemsko`. That `reyenigma` is Rey
  Enigma's own account could not be confirmed.
