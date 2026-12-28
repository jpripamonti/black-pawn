# Translations

Spanish and English are written in the code. Portuguese (Brazil), French, German, Italian and Russian are translations of the English text, kept in `data/i18n/<lang>/` and built into `js/lang/<lang>.js`; the page loads only the one in use.

After changing or adding a text:

1. `node scripts/build-lang.js --todo fr .agent/scratch/tr` writes what French lacks (new texts and those whose English changed), as `[{ id, en, es }]`. The same for `pt`, `de`, `it`, `ru`.
2. Translate each file into `{ id: translation }`, following the rules below, keeping its name.
3. `node scripts/build-lang.js --take fr <files>` checks them and adds them.
4. `node scripts/build-lang.js`, then `node scripts/generate-version.js` and the app builds.

`node scripts/build-lang.js --check` (part of `npm test`) names what is missing, out of date or no longer used; delete the latter from the JSON by running `--take` with any file of that part. Names of openings are in `openings.json`, by hand; what it lacks stays in English.

## Rules

Black Pawn is a free chess trainer (web, iPhone, Android) for club players: it takes your mistakes from real games and makes you play them again. The voice is that of a friendly, precise coach: plain words, short sentences, no hype. Translate for a native chess player: it must read as if written in that language, never as a word-for-word copy. Use the chess vocabulary players really use there.

Translate from `en`; `es` is there to settle doubts.


1. `{name}` tokens stay, with the same names. No other braces.
2. Counts. When a text has a number {n} (or another count such as {total}) next to a counted word, use the plural form: `{n} {n|partie|parties}`: exactly 2 forms (singular|plural), in Russian exactly 3: `{n} {n|позиция|позиции|позиций}` (1, 2-4, 5+). It works with any count token: `{total|…|…}`. Only plain text and plain {tokens} inside the forms. Do it even if English has no such thing; adjectives and verbs that agree go inside the forms too.
   A text whose id ends in `.one` is used only when the count is exactly 1: write it for 1.
   `{x?a|b}` in the English means "a if x is exactly 1, else b": you may keep it or use the `|` form.
3. Moves always keep the ENGLISH piece letters and are copied exactly: `Nf3`, `15.Bxh7+`, `[Nd7]`, `O-O`. The app rewrites them in the reader's own letters. Keep square brackets where they are. Never use the letters of the Spanish text. The same moves as in English must appear, no more and no fewer. Squares in words ("the e5 pawn") are free.
4. Spaces or punctuation at the very start or end of a text are there because texts are joined: keep them.
5. Names of products stay: Black Pawn, Stockfish, Lichess, Chess.com, iCloud, Google Drive, iPhone, Android. A setting or button quoted inside a text must be worded like that button's own translation.
6. Length: buttons, labels, tabs and titles must fit a phone: aim for the length of the English, at most about 30 % more. Opening ideas and facts also stay close to the English length.
7. Tokens get words filled in at run time (a piece, a player, a date, an opening). Look at how the text is used if the token matters for grammar: search the id in `js/` and `app.js` (you can read the whole repository, change nothing in it). Word the sentence so that any value works, with the inserted word in the nominative (German, Russian): use a colon, brackets or a rephrasing rather than a wrong case or gender. Texts `piece.def.*` are inserted into other sentences.
8. Do not assume the reader's gender (rephrase: "вы ответили", "you played" and the like are fine). Do not add or drop facts. In a fact about a language (etymology), keep its meaning true for the new reader.
9. Typography of the language: French «  » with non-breaking spaces and before : ; ! ?; German „ “; Russian « » ; Italian «»; Portuguese “ ”.

## Address and glossary
| English | pt (Brazil, "você") | fr ("tu") | de ("du") | it ("tu") | ru («вы», lower case) |
|---|---|---|---|---|---|
| Notebook | Caderno | Carnet | Notizbuch | Quaderno | Тетрадь |
| Classic games / Classics | Partidas clássicas / Clássicas | Parties classiques / Classiques | Klassische Partien / Klassiker | Partite classiche / Classiche | Классические партии / Классика |
| Your games | Suas partidas | Tes parties | Deine Partien | Le tue partite | Ваши партии |
| Openings | Aberturas | Ouvertures | Eröffnungen | Aperture | Дебюты |
| Learn theory / the book | Aprender teoria / o livro | Apprendre la théorie / la théorie | Theorie lernen / die Theorie | Imparare la teoria / la teoria | Изучать теорию / теория |
| line (opening) | linha | ligne | Variante | linea | вариант |
| Duel | Duelo | Duel | Duell | Duello | Дуэль |
| Daily challenge | Desafio do dia | Défi du jour | Tagesaufgabe | Sfida del giorno | Задача дня |
| streak | sequência | série | Serie | serie | серия |
| Progress | Progresso | Progrès | Fortschritt | Progressi | Прогресс |
| History (museum) | História | Histoire | Geschichte | Storia | История |
| School | Escola | École | Schule | Scuola | Школа |
| Settings | Ajustes | Réglages | Einstellungen | Impostazioni | Настройки |
| Profiles and data | Perfis e dados | Profils et données | Profile und Daten | Profili e dati | Профили и данные |
| Feedback (button) | Opinar | Ton avis | Feedback | Feedback | Отзыв |
| round / position | posição | position | Stellung | posizione | позиция |
| session | sessão | séance | Sitzung | sessione | тренировка |
| engine | motor | moteur | Engine | motore | движок |
| hint | dica | indice | Tipp | suggerimento | подсказка |
| review (a mistake) | revisar | réviser | wiederholen | ripassare | повторять |
| score / points | pontuação / pontos | score / points | Punktzahl / Punkte | punteggio / punti | результат / очки |
| accuracy | precisão | précision | Genauigkeit | precisione | точность |
| win chance | chance de vitória | chances de gain | Gewinnchance | probabilità di vittoria | шансы на победу |
| Brilliant / Best / Excellent / Good | Brilhante / Melhor / Excelente / Boa | Brillant / Meilleur / Excellent / Bon | Brillant / Beste / Ausgezeichnet / Gut | Brillante / Migliore / Ottima / Buona | Блестящий / Лучший / Отличный / Хороший (ход) |
| Inaccuracy / Mistake / Blunder | Imprecisão / Erro / Erro grave | Imprécision / Erreur / Gaffe | Ungenauigkeit / Fehler / Patzer | Imprecisione / Errore / Errore grave | Неточность / Ошибка / Зевок |
| the exchange (rook for minor piece) | qualidade | la qualité | die Qualität | la qualità | качество |
| fork, pin, skewer | garfo, cravada, espeto | fourchette, clouage, enfilade | Gabel, Fesselung, Spieß | forchetta, inchiodatura, infilata | вилка, связка, линейный удар |
| hanging piece | peça pendurada | pièce en prise | hängende Figur | pezzo in presa | незащищённая фигура |
| back rank | última fileira | dernière rangée | Grundreihe | ultima traversa | последняя горизонталь |
| outpost | posto avançado | avant-poste | Vorposten | avamposto | форпост |
| castle | rocar | roquer | rochieren | arroccare | рокировать(ся) |
| level names | Peão, Cavalo, Bispo, Torre, Dama, Rei, Grande Mestre | Pion, Cavalier, Fou, Tour, Dame, Roi, Grand maître | Bauer, Springer, Läufer, Turm, Dame, König, Großmeister | Pedone, Cavallo, Alfiere, Torre, Donna, Re, Grande maestro | Пешка, Конь, Слон, Ладья, Ферзь, Король, Гроссмейстер |

People: the usual spelling in the language (German Aljechin, Kasparow; French Alekhine, Kasparov; Russian Алехин, Каспаров, in Cyrillic, foreign players too). A chess piece worth of vocabulary: French "Dame", "Fou", "pat"; Italian "Donna", "Alfiere"; Russian "ферзь", "слон", "пат".

