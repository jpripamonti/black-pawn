// The page's side of the iPhone and Android apps. Only the apps load it (scripts/build-ios.js and scripts/build-android.js add
// it right after config.js); the website never does. On the iPhone the native side is
// ios/App/App/TrainerViewController.swift; on Android, android/host.js runs first and says what is different (LUDUS_HOST).
(function (root) {
  "use strict";

  const MARKER_KEY = "ludus.native.v1"; // present = web storage was not cleared since the last run
  const CHECKED_KEY = "ludus.native.checked";
  const SAVE_DELAY_MS = 800;

  const host = root.LUDUS_HOST || {
    platform: "ios",
    texts: root.LUDUS_IOS_TEXTS,
    googleClientId: root.LUDUS_CONFIG && root.LUDUS_CONFIG.googleIosClientId,
    google: true,
    post: (message) => root.webkit.messageHandlers.ludus.postMessage(message),
    ask: (type, method, extra) => root.webkit.messageHandlers.ludusCloud.postMessage(Object.assign({ type, method }, extra)),
    shareFile(fileName, text) {
      const file = new root.File([text], fileName, { type: "application/json" });
      return root.navigator.share({ files: [file] }).then(() => true, (error) => {
        if (error && error.name === "AbortError") return false;
        throw error;
      });
    },
  };

  function post(message) {
    try {
      host.post(message);
      return true;
    } catch (error) {
      return false;
    }
  }

  // Google refuses its sign-in inside an app's web view: the app signs in natively, with its own client id (none, no
  // Google). Shared links must point to the website.
  root.LUDUS_CONFIG = Object.assign({}, root.LUDUS_CONFIG, {
    googleClientId: host.googleClientId || "",
    platform: host.platform,
    publicUrl: "https://jpripamonti.github.io/ludus_scaccorum/",
    texts: host.texts || {},
  });

  // ---------- Progress backup ----------

  const storage = root.localStorage;
  let timer = null;
  let lastSaved = null;

  function snapshot() {
    const all = {};
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      all[key] = storage.getItem(key);
    }
    return JSON.stringify(all);
  }

  function saveNow() {
    root.clearTimeout(timer);
    timer = null;
    const text = snapshot();
    if (text !== lastSaved && post({ type: "backup", text })) lastSaved = text;
  }

  function saveSoon() {
    if (timer === null) timer = root.setTimeout(saveNow, SAVE_DELAY_MS);
  }

  ["setItem", "removeItem", "clear"].forEach((name) => {
    const original = root.Storage.prototype[name];
    root.Storage.prototype[name] = function (...args) {
      const result = original.apply(this, args);
      if (this === storage) saveSoon();
      return result;
    };
  });

  try {
    root.sessionStorage.setItem(CHECKED_KEY, "1");
    storage.setItem(MARKER_KEY, "1");
  } catch (error) {
    // Storage blocked or full: the page itself tells the person.
  }

  root.document.addEventListener("visibilitychange", () => {
    if (root.document.visibilityState === "hidden") saveNow();
  });
  root.addEventListener("pagehide", saveNow);

  // ---------- The first picture of the page: until then the iPhone shows "Opening Black Pawn…" over it ----------

  function ready() {
    post({ type: "ready", language: root.document.documentElement.lang });
  }

  // Two frames: the first draws the screen the scripts have just built.
  root.addEventListener("load", () => root.requestAnimationFrame(() => root.requestAnimationFrame(ready)));

  // ---------- Vibration: WebKit has no navigator.vibrate ----------

  if (!host.vibrates) root.navigator.vibrate = (pattern) => post({ type: "haptic", pattern: [].concat(pattern) });

  // ---------- Files: a web view cannot download, so the system share sheet saves them ----------

  post({ type: "awake", on: false }); // a page that was reloaded while it kept the screen on
  root.LudusNative = {
    // The screen stays on while the page is preparing positions (js: keepScreenAwake in app.js).
    keepAwake(on) {
      post({ type: "awake", on: Boolean(on) });
    },
    // Resolves true when the file was handed over, false when the person closed the sheet; rejects on failure.
    shareFile: host.shareFile,
  };

  // ---------- Clouds: js/auth.js decides, the native side answers (a promise per request) ----------

  const ask = host.ask;

  if (host.google) root.LudusNative.google = {
    signIn: (clientId, hint) => ask("google", "signIn", { clientId, hint: hint || "" }),
    refresh: (clientId) => ask("google", "refresh", { clientId }),
    signOut: (revoke) => ask("google", "signOut", { revoke: Boolean(revoke) }),
  };

  // Voice feedback (js/ui/feedback.js; ios/App/App/Feedback.swift, Feedback.java on Android).
  let heard = null;
  root.LudusNative.feedback = {
    status: () => ask("feedback", "status"), // { mail, version, model }
    record: (seconds) => ask("feedback", "record", { seconds }), // { error: "denied" | "failed" } or {}
    stop: () => ask("feedback", "stop"), // { seconds }
    play: () => ask("feedback", "play"),
    stopPlaying: () => ask("feedback", "stopPlaying"),
    discard: () => ask("feedback", "discard"),
    send: (mail) => ask("feedback", "send", mail), // { result: "sent" | "saved" | "cancelled" | "failed" }
    share: (mail) => ask("feedback", "share", mail), // { result: "shared" | "cancelled" | "failed" }
    settings: () => ask("feedback", "settings"),
    freeze: () => ask("feedback", "freeze"), // a still of the screen covers the page
    takePicture: () => ask("feedback", "takePicture"), // { picture: a data: URL }, or { error }; the file is kept for send and share
    unfreeze: () => ask("feedback", "unfreeze"),
    removePicture: () => ask("feedback", "removePicture"),
    onEvent(fn) { heard = fn; },
    emit(event) { if (heard) heard(event); },
  };

  // Only in a build with the iCloud permission (the native side sets LUDUS_ICLOUD before the page starts).
  if (root.LUDUS_ICLOUD === true) {
    let listener = null;
    root.LudusNative.icloud = {
      status: () => ask("icloud", "status"),
      connect: () => ask("icloud", "connect"),
      read: () => ask("icloud", "read"),
      write: (text, id) => ask("icloud", "write", { text, id }),
      resolve: (id) => ask("icloud", "resolve", { id }),
      remove: () => ask("icloud", "remove"),
      onEvent(fn) { listener = fn; },
      emit(event) { if (listener) listener(event); },
    };
  }
})(window);
