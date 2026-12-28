# Android app

The website's own files inside a Capacitor web view, like the iPhone app (`docs/IOS_APP.md`): one codebase, free, with Stockfish under
GPL-3.0-or-later. Its id is `io.github.jpripamonti.blackpawn`, which can never change once the app is on Google Play. Android 7 or newer.

## Build

1. `node scripts/build-android.js` copies the published files plus the app's own scripts into `android/app/src/main/assets/public`
   (git-ignored). Run it again after any change to the web files.
2. Write where the Android tools are in `android/local.properties` (git-ignored): `sdk.dir=<folder>`. They need `platforms;android-36`
   and `build-tools;36.0.0`.
3. In `android/`, with `JAVA_HOME` on Java 21 or newer: `./gradlew assembleDebug`, then
   `adb install -r app/build/outputs/apk/debug/app-debug.apk`.

There is no npm dependency: Gradle downloads Capacitor (`com.capacitorjs:core`), pinned to the same version as the iPhone app.

For Google Play: `./gradlew bundleRelease`, signed with the key described in `android/keystore.properties` (git-ignored: `storeFile`,
`storePassword`, `keyAlias`, `keyPassword`). Without that file the result is not signed. Each upload needs a higher `versionCode` in
`android/app/build.gradle`.

## How it is put together

`index.html` loads, after `config.js`: the iPhone's texts, `android/texts.js` (the same with this device's words, plus a few of its own),
`android/host.js` (how to reach the native side) and `ios/native.js` (the page's side of both apps). `Ludus.config.platform` is
`"android"`; shared code asks whether there is a platform, not which one.

| Topic | In the app |
|---|---|
| Progress | Every localStorage key is also copied to `files/progress-backup.json` (`ProgressBackup.java`). It is the only file Android's own backup takes (`res/xml`), so the progress comes back on a new phone or after reinstalling, for whoever has that backup on. Web storage wins while it still has `ludus.native.v1`. |
| Clouds | Neither iCloud nor Google Drive is offered: Google refuses its sign-in inside a web view. |
| Download of the progress file | The system's screen to choose a place (`Phone.java`, `saveFile`). |
| Feedback | `Feedback.java`: the same as on the iPhone. With one email app it opens directly; with several, a list of only those; with none, the share sheet with the address copied. Android does not tell whether the email was sent, so the message says it went to the other app. What is handed over is a copy in `cache/outbox`, deleted from the second day on. |
| Edges and keyboard | `MainActivity.java` ends the web view where the bars, the camera hole and the keyboard start; Capacitor's own handling is off (`capacitor.config.json`). The page sees no safe-area insets. |
| Opening | `OpeningCover.java` covers the web view with the logo, "Opening Black Pawn…" and a spinner until the page says it is ready, 12 seconds at most. The logo is where Android's own starting screen has it (Android 12 or newer), and that screen is taken away without its fade, which made the logo blink. The language is the last one used in the page. |
| Back | The page's own history; with nowhere to go back to, the app goes to the background. |
| Text size | The page enlarges its own text from the system's size (`LUDUS_TEXT_SCALE`), and the web view's zoom of text is fixed at 100%. |
| Share | `navigator.share` is provided by `android/host.js`: the web view has none. |

## Try it on a virtual phone

`sdkmanager "emulator" "system-images;android-36;google_apis;arm64-v8a"`, create one with `avdmanager` and start it. A debug build can be
inspected at `chrome://inspect`. To check that the progress comes back, choose the local backup
(`adb shell bmgr transport com.android.localtransport/.LocalTransport`), then `adb shell bmgr backupnow <id>`, uninstall and install.
