# Google Play listing

What to paste in Play Console. The app is free, with no purchases and no ads. Prepared on 2026-12-28; nothing is uploaded yet. The texts and
pictures wait for the owner's approval. Building the file to upload: `docs/ANDROID_APP.md`. The iPhone's: `docs/APP_STORE.md`.

| Field | Spanish (Latin America) | English (United States) |
| --- | --- | --- |
| Name (30) | Black Pawn Chess | Black Pawn Chess |
| Short description (80) | Entrená ajedrez con los errores de tus propias partidas y entendé cada jugada. | Train chess on the mistakes from your own games and understand every move. |

- Type and category: Game > Board. Price: free (a free app can never become a paid one).
- Privacy policy: https://jpripamonti.github.io/black-pawn/privacy.html (it already covers Android)
- Website: https://jpripamonti.github.io/black-pawn/support.html. Contact email: `supportEmail` in `config.js`. Leave the telephone empty.

## Description (Spanish)

```text
Aprendé ajedrez de tus propios errores. Gratis, sin anuncios y de código abierto.

Black Pawn baja tus partidas públicas de Lichess o Chess.com, encuentra dónde te equivocaste y te pone otra vez frente a esas posiciones. Cuanto más cerca estés de la mejor jugada, más puntos ganás. Después te explica por qué.

ENTRENÁ SIN CONEXIÓN
Prepará hasta 300 partidas tuyas, poné el modo avión y seguí mejorando.

APRENDÉ APERTURAS ENTENDIÉNDOLAS
38 aperturas, con la idea detrás de las jugadas clave. Y mirá en qué jugada te saliste del libro en tus propias partidas.

NO REPITAS EL MISMO ERROR
Las posiciones que fallaste vuelven cada vez más espaciadas, hasta que las sepas.

Y ADEMÁS
- 29 partidas clásicas para jugar en el lugar del maestro.
- Un desafío por día.
- Duelos con otra persona en el mismo teléfono.
- Un museo con la historia del ajedrez.

TUYO DE VERDAD
Sin cuentas, sin compras y sin seguimiento. El motor Stockfish analiza en tu teléfono, y tu progreso queda ahí. Si tenés activada la copia de seguridad de Android, también vuelve cuando cambiás de teléfono.

El código está a la vista de todos (GPL-3.0): https://github.com/jpripamonti/black-pawn. Es un proyecto independiente, sin afiliación con Chess.com ni Lichess.
```

## Description (English)

```text
Learn chess from your own mistakes. Free, no ads and open source.

Black Pawn downloads your public games from Lichess or Chess.com, finds where you went wrong and puts you back in front of those positions. The closer you get to the best move, the more points you earn. Then it explains why.

TRAIN WITHOUT A CONNECTION
Prepare up to 300 of your games, switch to airplane mode and keep improving.

LEARN OPENINGS BY UNDERSTANDING THEM
38 openings, with the idea behind the key moves. And see on which move you left the book in your own games.

STOP REPEATING THE SAME MISTAKE
The positions you missed come back further and further apart, until you know them.

AND ALSO
- 29 classic games to play in the master's place.
- A challenge every day.
- Duels with another person on the same phone.
- A museum with the history of chess.

TRULY YOURS
No accounts, no purchases and no tracking. The Stockfish engine runs on your phone, and your progress stays there. If you have Android's backup turned on, it also comes back when you change phones.

The code is open for everyone to see (GPL-3.0): https://github.com/jpripamonti/black-pawn. It is an independent project, not affiliated with Chess.com or Lichess.
```

## Pictures

In `docs/google-play`: `icon.png` (512x512) and, in `es` and `en`, `feature.png` (1024x500) and eight phone screenshots in order (1440x2560).

- [Google's rules](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en), read on 2026-12-28: 2 to 8 phone
  screenshots, PNG or JPEG without transparency, up to 8 MB; to be recommended in the store, at least four in 9:16 of 1080x1920 or more. Words
  over the picture take at most 20% of it, and never say "free", "best", "new" or "download now". No drawings of devices.
- Made on 2026-12-28 from the real app in an emulator (screen set to 1080x2130, 420 dpi) with the demo learner of
  `scripts/e2e/track-seed.js`. Take them again if the screens change much.
- Alternative text (140): the words over each picture.

## Data safety form

[Google's rules](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), read on 2026-12-28 (the second half of that page
only through a summary: check the wording on screen). They are stricter than Apple's: data counts as "collected" when the app sends it
off the phone, "irrespective of whether data is transmitted to you or a third-party server". So the answer here is not the App Store's "nothing".

| Question | Answer | Why |
| --- | --- | --- |
| Does the app collect or share any of the listed data? | Yes | The username goes from the phone to Lichess or Chess.com |
| Which data | Personal info > User IDs | The only one the app itself sends |
| Collected / shared | Collected; not shared | Google does not count as sharing a transfer the person starts and expects; here they type the name and confirm the download |
| Processed ephemerally | No | We cannot promise what Lichess or Chess.com keep |
| Required or optional | Optional | Everything else works without it |
| Purpose | App functionality | |
| Encrypted in transit | Yes | HTTPS only |
| Way to ask for deletion | No | What is declared never reaches us; the copy on the phone is deleted inside the app |

Left out, as we read the rules (the page does not name either case):

- Feedback: the app prepares an email and the person sends it from their own email app. The app transmits nothing. Cautious alternative: declare
  email address, voice recordings, photos, diagnostics and other user content as collected, optional, for "Developer communications".
- Android's backup: made by the system, in the person's own Google account.

## Content rating and audience

- Rating questionnaire (IARC): category "Game". Answer "No" to violence, fear, sex, bad language, drugs, gambling (real or simulated),
  purchases, location sharing, and people interacting or exchanging content (the duel is between two people on one phone). Expected: suitable for everyone.
  [Google's page](https://support.google.com/googleplay/android-developer/answer/9859655?hl=en) does not list the questions: read each one on screen.
- Target audience: 13-15, 16-17 and 18 or over. Decided by the owner on 2026-12-28. With any group under 13 the
  [Families policy](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en) applies; the doubts there are the username sent to
  Lichess or Chess.com and the voice message of Feedback, which would need an age question first. Declaring 13 or over does not by itself stop younger people from installing it.
- If asked whether the store page could appeal to children: No.

## Other declarations (App content)

- Ads: No.
- App access: everything is available without signing in. Note for the reviewer: "No sign-in is needed. Tap 'Start training' and play a move; 'See the summary' and
  'Back to start' lead to every training mode. Only downloading a person's own public games needs the internet."
- Government, financial, health and news apps, if asked: No. Advertising ID: not used.
- Permissions: the microphone, only while the person records a voice message for Feedback.
- European Union, trader status: the same decision as for Apple, not a trader (`docs/APP_STORE.md`); confirm it for this account.

## The account and the first release

Read in Google's help on 2026-12-28:

- [Account](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en): 25 dollars once, identity document, and a real phone with
  Android 10 or newer to verify it.
- [What people see](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) of a personal account that earns nothing: the
  owner's legal name, country and developer email. The full address only appears for accounts that earn money.
- [Testing](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en): a new personal account needs a closed test with at least 12
  people who stay in it for 14 days in a row; then it asks for access to production, reviewed usually within 7 days.
- [Signing](https://support.google.com/googleplay/android-developer/answer/9842756?hl=en): Google keeps the key that signs what people install. The one
  created here only identifies who uploads, and Google can replace it if it is lost.
- [Android version](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en): new apps must target Android 16 (API 36), as this one does.
