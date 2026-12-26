// Feedback (Ludus.Feedback): the "Opinar" button that is on every screen and the sheet it opens. Styles: css/feedback.css
// (prefix .fb-).
//
// In the iPhone app a recording comes first: record (5 minutes at most), listen, and send it as an attachment of an email
// the person sees and sends (LudusNative.feedback, ios/App/App/Feedback.swift). Writing is the second choice. On the
// website only writing is offered, because a mailto: link cannot carry a file.
// There is no server: the message goes from the person's own email to config.supportEmail.
//
//   Ludus.Feedback.open()     every [data-feedback-open] button calls it
//   Ludus.Feedback.isOpen()   the round clock sleeps meanwhile (app.js); the bus says "feedback:changed"
//
// Closing the sheet loses nothing: a recording is stopped and kept, and so is the text, until they are sent or discarded.
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Feedback = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const L = () => root.Ludus || {};
  const h = (tag, attrs, ...children) => L().util.h(tag, attrs, ...children);
  const t = (key, params) => L().i18n.t(key, params);
  const icon = (name, size) => L().ui.icon(name, { size });

  const MAX_SECONDS = 300;
  const MAX_TEXT = 2000;

  const TEXT = {
    es: {
      "feedback.button": "Opinar",
      "feedback.title": "¿Qué te parece Black Pawn?",
      "feedback.lead": "Contanos qué te gusta, qué falla o qué falta.",
      "feedback.record": "Grabar un audio",
      "feedback.record.hint": "Hasta 5 minutos",
      "feedback.write": "Prefiero escribir",
      "feedback.speak": "Mejor grabo un audio",
      "feedback.recording": "Grabando",
      "feedback.time": "{now} de {max}",
      "feedback.stop": "Listo",
      "feedback.recorded": "Tu audio dura {time}",
      "feedback.recorded.limit": "Llegaste a los 5 minutos. Lo que grabaste está listo para enviar.",
      "feedback.play": "Escuchar",
      "feedback.playing.stop": "Detener",
      "feedback.again": "Grabar de nuevo",
      "feedback.send": "Enviar",
      "feedback.choose": "Elegir con qué app enviarlo",
      "feedback.text.label": "Tu mensaje",
      "feedback.text.empty": "Escribí tu mensaje antes de enviarlo.",
      "feedback.includes": "Se envía desde tu correo. Agregamos la versión de la app y la pantalla donde estás.",
      "feedback.noMail": "Este iPhone no tiene una cuenta en la app Mail. Elegí otra app de correo y mandalo a:",
      "feedback.address": "Si no se abre tu correo, copiá el mensaje y mandalo a:",
      "feedback.copy.address": "Copiar dirección",
      "feedback.copy.message": "Copiar mensaje",
      "feedback.copied": "Copiado",
      "feedback.copy.failed": "No se pudo copiar. Podés seleccionar el texto y copiarlo.",
      "feedback.denied": "El iPhone no le permite usar el micrófono a Black Pawn. Podés activarlo en Ajustes del iPhone, o escribirnos.",
      "feedback.denied.settings": "Abrir Ajustes del iPhone",
      "feedback.error.record": "No se pudo grabar. Probá de nuevo o escribinos.",
      "feedback.error.play": "No se pudo reproducir el audio. Podés enviarlo igual o grabar de nuevo.",
      "feedback.error.send": "No se pudo enviar. Lo que hiciste sigue acá: probá de nuevo.",
      "feedback.sent": "¡Gracias! Tu mensaje va en camino.",
      "feedback.saved": "Tu mensaje quedó en los borradores de Mail.",
      "feedback.shared": "¡Gracias por tu opinión!",
      "feedback.mail.subject": "Mi opinión sobre Black Pawn",
      "feedback.mail.audio": "Te mando un audio con mi opinión.",
      "feedback.mail.version": "Versión: {version}",
      "feedback.mail.screen": "Pantalla: {screen}",
      "feedback.screen.game": "Partida",
      "feedback.screen.setup": "Armar una sesión",
      "feedback.screen.landing": "Bienvenida",
      "feedback.screen.openings": "Errores en tus aperturas",
      "feedback.screen.theory": "Teoría de aperturas",
    },
    en: {
      "feedback.button": "Feedback",
      "feedback.title": "What do you think of Black Pawn?",
      "feedback.lead": "Tell us what you like, what fails or what is missing.",
      "feedback.record": "Record a voice message",
      "feedback.record.hint": "Up to 5 minutes",
      "feedback.write": "Write instead",
      "feedback.speak": "Record a voice message instead",
      "feedback.recording": "Recording",
      "feedback.time": "{now} of {max}",
      "feedback.stop": "Done",
      "feedback.recorded": "Your message lasts {time}",
      "feedback.recorded.limit": "You reached 5 minutes. What you recorded is ready to send.",
      "feedback.play": "Listen",
      "feedback.playing.stop": "Stop",
      "feedback.again": "Record again",
      "feedback.send": "Send",
      "feedback.choose": "Choose an app to send it",
      "feedback.text.label": "Your message",
      "feedback.text.empty": "Write your message before sending it.",
      "feedback.includes": "It is sent from your email. We add the app version and the screen you are on.",
      "feedback.noMail": "This iPhone has no account in the Mail app. Choose another email app and send it to:",
      "feedback.address": "If your email does not open, copy the message and send it to:",
      "feedback.copy.address": "Copy address",
      "feedback.copy.message": "Copy message",
      "feedback.copied": "Copied",
      "feedback.copy.failed": "It could not be copied. You can select the text and copy it.",
      "feedback.denied": "The iPhone does not let Black Pawn use the microphone. You can turn it on in the iPhone's Settings, or write to us.",
      "feedback.denied.settings": "Open the iPhone's Settings",
      "feedback.error.record": "It could not be recorded. Try again or write to us.",
      "feedback.error.play": "The message could not be played. You can still send it or record again.",
      "feedback.error.send": "It could not be sent. What you made is still here: try again.",
      "feedback.sent": "Thank you! Your message is on its way.",
      "feedback.saved": "Your message is in the drafts of Mail.",
      "feedback.shared": "Thank you for your feedback!",
      "feedback.mail.subject": "My feedback on Black Pawn",
      "feedback.mail.audio": "I am sending you a voice message with my feedback.",
      "feedback.mail.version": "Version: {version}",
      "feedback.mail.screen": "Screen: {screen}",
      "feedback.screen.game": "Game",
      "feedback.screen.setup": "Set up a session",
      "feedback.screen.landing": "Welcome",
      "feedback.screen.openings": "Mistakes in your openings",
      "feedback.screen.theory": "Opening theory",
    },
  };
  if (L().i18n) L().i18n.register(TEXT);

  // ---------- State ----------

  // view: start | recording | recorded | write | denied
  const state = { handle: null, body: null, view: "", busy: false, seconds: 0, atLimit: false, playing: false, text: "", screen: "", mail: true, version: "", error: "", startedAt: 0, ticker: null };

  const native = () => (root.LudusNative && root.LudusNative.feedback) || null;
  const address = () => String((L().config && L().config.supportEmail) || "").trim();
  const isOpen = () => Boolean(state.handle);

  function clock(seconds) {
    const whole = Math.max(0, Math.round(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }

  // ---------- The message ----------

  function screenName(id) {
    const i18n = L().i18n;
    const nav = { museum: "history" }[id] || id;
    const key = [`feedback.screen.${id}`, `shell.nav.${nav}`, `shell.title.${id}`].find((name) => i18n.has(name));
    return key ? t(key) : id;
  }

  function webVersion() {
    const meta = root.document.querySelector('meta[name="ludus-version"]');
    return `web ${meta ? meta.getAttribute("content") : ""}`.trim();
  }

  function message(audio) {
    const lines = [audio ? t("feedback.mail.audio") : state.text.trim(), "", "--", t("feedback.mail.version", { version: state.version || webVersion() })];
    if (state.screen) lines.push(t("feedback.mail.screen", { screen: screenName(state.screen) }));
    return { to: address(), subject: t("feedback.mail.subject"), body: lines.join("\n"), audio: Boolean(audio) };
  }

  function mailto(mail) {
    return `mailto:${mail.to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body.replace(/\n/g, "\r\n"))}`;
  }

  // ---------- Views ----------

  function button(kind, label, iconName, onclick, extra) {
    return h("button", Object.assign({ type: "button", class: `btn btn-${kind}`, disabled: state.busy, onclick }, extra), iconName ? icon(iconName, 18) : null, h("span", { class: "btn-label" }, label));
  }

  const textLink = (label, onclick) => h("button", { type: "button", class: "btn btn-ghost fb-other", disabled: state.busy, onclick }, h("span", { class: "btn-label" }, label));

  function copyButton(key, value) {
    return button("secondary", t(key), null, () => {
      const done = (name, kind) => L().ui.toast(t(name), { kind, duration: 3200 });
      const clipboard = root.navigator && root.navigator.clipboard;
      if (!clipboard) return done("feedback.copy.failed", "error");
      return clipboard.writeText(value()).then(() => done("feedback.copied", "success"), () => done("feedback.copy.failed", "error"));
    });
  }

  function addressBlock(key, withMessage) {
    return h("div", { class: "fb-address" },
      h("p", null, t(key)),
      h("p", { class: "fb-mail" }, address()),
      h("div", { class: "fb-row" }, copyButton("feedback.copy.address", address), withMessage ? copyButton("feedback.copy.message", () => message(false).body) : null));
  }

  function sendButton(onclick) {
    return button("primary", t(native() && !state.mail ? "feedback.choose" : "feedback.send"), native() && !state.mail ? "external" : "arrow-right", onclick, { class: "btn btn-primary btn-lg fb-send" });
  }

  const VIEWS = {
    start: () => [
      h("p", { class: "fb-lead" }, t("feedback.lead")),
      h("button", { type: "button", class: "fb-record", disabled: state.busy, onclick: record },
        h("span", { class: "fb-mic", "aria-hidden": "true" }, icon("mic", 40)),
        h("span", { class: "fb-record-label" }, t("feedback.record")),
        h("span", { class: "fb-hint" }, t("feedback.record.hint"))),
      textLink(t("feedback.write"), () => show("write")),
    ],
    recording: () => [
      h("div", { class: "fb-live" },
        h("p", { class: "fb-live-label", role: "status" }, h("span", { class: "fb-dot", "aria-hidden": "true" }), t("feedback.recording")),
        h("p", { class: "fb-time", role: "timer", "aria-live": "off" }, t("feedback.time", { now: clock(elapsed()), max: clock(MAX_SECONDS) }))),
      button("primary", t("feedback.stop"), "check", stop, { class: "btn btn-primary btn-lg fb-send" }),
    ],
    recorded: () => [
      h("p", { class: "fb-lead", role: "status" }, state.atLimit ? t("feedback.recorded.limit") : t("feedback.recorded", { time: clock(state.seconds) })),
      h("div", { class: "fb-row" },
        button("secondary", t(state.playing ? "feedback.playing.stop" : "feedback.play"), state.playing ? "pause" : "play", togglePlay),
        button("secondary", t("feedback.again"), "refresh", record)),
      state.mail ? null : addressBlock("feedback.noMail", false),
      sendButton(() => send(true)),
      h("p", { class: "fb-hint" }, t("feedback.includes")),
      textLink(t("feedback.write"), () => show("write")),
    ],
    write: () => [
      h("div", { class: "field" },
        h("label", { for: "fb-text" }, t("feedback.text.label")),
        h("textarea", { id: "fb-text", class: "input fb-text", rows: 5, maxlength: MAX_TEXT, oninput: (event) => { state.text = event.target.value; } }, state.text)),
      native() && !state.mail ? addressBlock("feedback.noMail", false) : null,
      sendButton(() => send(false)),
      h("p", { class: "fb-hint" }, t("feedback.includes")),
      native() ? textLink(t("feedback.speak"), () => show(state.seconds ? "recorded" : "start")) : addressBlock("feedback.address", true),
    ],
    denied: () => [
      h("p", { class: "fb-lead", role: "status" }, t("feedback.denied")),
      button("primary", t("feedback.denied.settings"), "settings", () => { native().settings(); show("start"); }),
      textLink(t("feedback.write"), () => show("write")),
    ],
  };

  // The text field, or the sheet's content as a whole: a ring around a button nobody chose looks like a choice.
  const focusTarget = () => state.body.querySelector("textarea") || state.body;

  function paint(focus) {
    if (!state.body) return;
    // Repainting must not leave the keyboard on a button that is gone.
    while (state.body.firstChild) state.body.removeChild(state.body.firstChild);
    VIEWS[state.view]().filter(Boolean).forEach((node) => state.body.appendChild(node));
    if (state.error) state.body.appendChild(h("p", { class: "field-error", role: "alert" }, t(state.error)));
    if (!focus) return;
    focusTarget().focus();
  }

  function show(view, error) {
    if (state.view === "recorded" && view !== "recorded") stopPlaying();
    state.view = view;
    state.error = error || "";
    paint(true);
  }

  // Runs one request to the iPhone at a time; a refusal of the bridge counts as a failure of that request.
  function request(run) {
    if (state.busy) return Promise.resolve(null);
    state.busy = true;
    paint(false);
    return Promise.resolve().then(run).catch(() => ({ error: "failed" })).then((answer) => {
      state.busy = false;
      return answer || {};
    });
  }

  // ---------- Recording ----------

  const elapsed = () => Math.min(MAX_SECONDS, (Date.now() - state.startedAt) / 1000);

  function stopTicker() {
    if (state.ticker) root.clearInterval(state.ticker);
    state.ticker = null;
  }

  async function record() {
    if (state.busy) return;
    state.playing = false;
    const answer = await request(() => native().record(MAX_SECONDS));
    if (answer.error) {
      state.seconds = 0;
      show(answer.error === "denied" ? "denied" : "start", answer.error === "denied" ? "" : "feedback.error.record");
      return;
    }
    if (!isOpen()) { // closed while the iPhone was asking for the microphone
      state.seconds = 0;
      native().discard();
      return;
    }
    state.seconds = 0;
    state.atLimit = false;
    state.startedAt = Date.now();
    show("recording");
    stopTicker();
    state.ticker = root.setInterval(() => {
      const time = state.body && state.body.querySelector(".fb-time");
      if (time) time.textContent = t("feedback.time", { now: clock(elapsed()), max: clock(MAX_SECONDS) });
    }, 500);
  }

  // The iPhone may end it first: the 5 minutes, a phone call, or the app left for another one.
  function recorded(seconds) {
    if (state.view !== "recording") return;
    stopTicker();
    state.seconds = Number(seconds) || 0;
    state.atLimit = state.seconds >= MAX_SECONDS - 1;
    if (state.seconds > 0) show("recorded");
    else show("start", "feedback.error.record");
  }

  async function stop() {
    if (state.busy) return;
    const answer = await request(() => native().stop());
    recorded(answer.seconds);
  }

  function stopPlaying() {
    if (!state.playing) return;
    state.playing = false;
    native().stopPlaying();
  }

  async function togglePlay() {
    if (state.playing) {
      stopPlaying();
      paint(true);
      return;
    }
    const answer = await request(() => native().play());
    state.playing = !answer.error && isOpen();
    state.error = answer.error ? "feedback.error.play" : "";
    if (!isOpen() && !answer.error) native().stopPlaying();
    paint(true);
  }

  // ---------- Sending ----------

  function forget() {
    state.seconds = 0;
    state.text = "";
    if (native()) native().discard();
  }

  async function send(audio) {
    if (state.busy) return;
    if (!audio && !state.text.trim()) {
      show("write", "feedback.text.empty");
      return;
    }
    state.error = "";
    if (audio) stopPlaying();
    const mail = message(audio);
    const app = native();
    if (!app) {
      // Nothing says whether an email program opened: the text stays and the address is in sight.
      root.location.href = mailto(mail);
      return;
    }
    const { result } = await request(() => (state.mail ? app.send(mail) : app.share(mail)));
    if (["sent", "saved", "shared"].includes(result)) {
      forget();
      if (state.handle) state.handle.close("sent");
      L().ui.toast(t(`feedback.${result}`), { kind: "success", duration: 4000 });
      return;
    }
    show(audio ? "recorded" : "write", result === "cancelled" ? "" : "feedback.error.send");
  }

  // ---------- Open and close ----------

  function changed() {
    if (L().bus) L().bus.emit("feedback:changed", { open: isOpen() });
  }

  function closed() {
    const wasRecording = state.view === "recording";
    stopTicker();
    stopPlaying();
    state.handle = null;
    state.body = null;
    if (wasRecording) {
      state.view = "";
      native().stop().then((answer) => { state.seconds = Number(answer && answer.seconds) || 0; }, () => {});
    }
    changed();
  }

  async function open() {
    if (isOpen() || state.busy) return;
    const app = native();
    const router = L().router;
    state.screen = (router && router.current && router.current()) || "";
    state.error = "";
    state.playing = false;
    state.atLimit = false;
    state.view = !app ? "write" : state.seconds ? "recorded" : state.text ? "write" : "start";
    state.body = h("div", { class: "fb-body", tabindex: "-1" });
    paint(false);
    state.handle = L().ui.sheet({
      title: t("feedback.title"),
      size: "sm",
      className: "fb-sheet",
      body: state.body,
      initialFocus: focusTarget(),
      onClose: closed,
    });
    changed();
    if (!app) return;
    try {
      const status = await app.status();
      const mail = status.mail !== false;
      state.version = String(status.version || "");
      if (mail !== state.mail) {
        state.mail = mail;
        if (state.view !== "recording") paint(true);
      }
    } catch (error) {
      // The defaults stand: Mail, and the version of the page.
    }
  }

  function label() {
    root.document.querySelectorAll("[data-feedback-open]").forEach((node) => {
      const words = node.querySelector(".fb-open-label");
      if (words) words.textContent = t("feedback.button");
      node.setAttribute("aria-label", t("feedback.button"));
      node.setAttribute("title", t("feedback.button"));
      node.hidden = !address();
    });
  }

  function mount() {
    root.document.querySelectorAll("[data-feedback-open]").forEach((node) => node.addEventListener("click", open));
    label();
    if (L().bus) L().bus.on("language:changed", label);
    const app = native();
    if (!app) return;
    app.discard(); // what a page that was reloaded left behind
    app.onEvent((event) => {
      if (event.type === "recorded") recorded(event.seconds);
      if (event.type === "played" && state.playing) {
        state.playing = false;
        paint(true);
      }
    });
  }

  return { mount, open, isOpen, TEXT, MAX_SECONDS, _state: state, _mailto: mailto };
});
