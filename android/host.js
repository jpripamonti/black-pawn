// How the page talks to the Android app. scripts/build-android.js adds it before ios/native.js, which is the page's side of
// both apps. The native side: Phone.java and Feedback.java, in android/app/src/main/java.
(function (root) {
  "use strict";

  const phone = root.LudusPhone; // answers at once (Phone.java, Now)
  const ask = (plugin, method, extra) => root.Capacitor.nativePromise(plugin, method, extra || {});

  // The progress comes back from the copy Android's backup kept. Web storage wins whenever it still has the marker native.js
  // leaves; the session flag stops a reload after "delete all data" from bringing back what was just deleted.
  try {
    const saved = root.localStorage.getItem("ludus.native.v1") || root.sessionStorage.getItem("ludus.native.checked") ? "" : phone.savedProgress();
    const values = saved ? JSON.parse(saved) : {};
    Object.keys(values).forEach((key) => {
      if (root.localStorage.getItem(key) === null) root.localStorage.setItem(key, String(values[key]));
    });
  } catch (error) {
    console.error("[Ludus] progress could not be restored", error);
  }

  root.LUDUS_TEXT_SCALE = Number(phone.textScale()) || 1;

  // Android's web view has no share sheet.
  root.navigator.share = (data) => ask("Phone", "shareText", { title: data.title || "", text: [data.text, data.url].filter(Boolean).join("\n") });

  root.LUDUS_HOST = {
    platform: "android",
    texts: root.LUDUS_ANDROID_TEXTS,
    vibrates: true, // the web view has navigator.vibrate
    post(message) {
      if (message.type === "backup") phone.saveProgress(message.text);
      if (message.type === "awake") phone.keepAwake(message.on);
      if (message.type === "ready") phone.ready(message.language);
    },
    ask: (type, method, extra) => ask({ feedback: "Feedback" }[type], method, extra),
    // Resolves true when the file was saved, false when the person closed the screen; rejects on failure.
    shareFile: (name, text) => ask("Phone", "saveFile", { name, text }).then((answer) => answer.saved),
  };
})(window);
