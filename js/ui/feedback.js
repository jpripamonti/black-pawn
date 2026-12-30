// Feedback (Ludus.Feedback): the "Opinar" button that is on every screen and the sheet it opens. Styles: css/feedback.css
// (prefix .fb-).
//
// People give it for free, so it asks for as little as it can: one page to speak, to write or both, and nothing is
// required. In the iPhone app speaking is one tap to begin (5 minutes at most) and one to end, which opens the email with
// everything in it; the person sends it there, from their own account, to config.supportEmail (LudusNative.feedback,
// ios/App/App/Feedback.swift). A picture of the screen is taken only when they ask for one, and they see it first.
// The website only offers writing, because a mailto: link cannot carry a file.
//
// Under the message go a few lines about the app and the phone (contextNow), which the person can read and delete there.
// They say where the message was begun, and nothing of the person's games, names or accounts.
//
//   Ludus.Feedback.open()     every [data-feedback-open] button calls it
//   Ludus.Feedback.isOpen()   the round clock sleeps meanwhile (app.js); the bus says "feedback:changed"
//
// Closing the sheet loses nothing: a recording is stopped and kept, and so are the text and the picture, until they are
// sent or taken off.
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
  const SCREENS_KEPT = 5;
  const PROBLEMS_KEPT = 3;

  const TEXT = {
    es: {
      "feedback.button": "Opinar",
      "feedback.title": "¿Qué te parece Black Pawn?",
      "feedback.lead": "Contanos qué te gusta, qué falla o qué falta.",
      "feedback.record": "Grabar un audio",
      "feedback.record.hint": "Hasta 5 minutos",
      "feedback.recording": "Grabando",
      "feedback.stop": "Listo",
      "feedback.recorded": "Tu audio dura {time}",
      "feedback.recorded.limit": "Llegaste a los 5 minutos. Lo que grabaste está listo para enviar.",
      "feedback.play": "Escuchar",
      "feedback.playing.stop": "Detener",
      "feedback.again": "Grabar de nuevo",
      "feedback.send": "Enviar",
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
      "feedback.screen.game": "Partida",
      "feedback.screen.setup": "Armar una sesión",
      "feedback.screen.landing": "Bienvenida",
      "feedback.screen.theory": "Aprender teoría",
      "feedback.screen.book": "Donde me fui del libro",
      "feedback.stop.hint": "Se abre tu correo con el audio, listo para enviar",
      "feedback.time": "{now} de {max}",
      "feedback.remove": "Eliminar el audio",
      "feedback.write": "O escribilo acá",
      "feedback.write.only": "Tu mensaje",
      "feedback.words": "Agregá algo por escrito",
      "feedback.picture.add": "Agregar una captura de la pantalla",
      "feedback.picture": "La pantalla donde estabas",
      "feedback.picture.see": "Ver la captura más grande",
      "feedback.picture.remove": "Quitar la captura",
      "feedback.error.picture": "No se pudo hacer la captura. Podés mandar tu mensaje sin ella.",
      "feedback.includes": "Se envía desde tu correo, con unas líneas sobre la app, tu iPhone y las últimas pantallas que abriste. Ahí podés leerlas o borrarlas.",
      "feedback.includes.web": "Se envía desde tu correo, con unas líneas sobre la app y las últimas pantallas que abriste. Ahí podés leerlas o borrarlas.",
      "feedback.noMail": "Este iPhone no tiene una cuenta en la app Mail. El botón copia esta dirección: pegala como destinatario en la app de correo que elijas.",
      "feedback.choose": "Copiar la dirección y elegir app",
      "feedback.mail.audio": "Mi opinión está en el audio adjunto.",
      "feedback.mail.picture": "Mi opinión está en la captura adjunta.",
      "feedback.mail.added": "Agregado por la app. Borrá lo que no quieras enviar:",
      "feedback.mail.version": "Versión: {version}",
      "feedback.mail.phone": "iPhone: {model}",
      "feedback.mail.screen": "Pantalla: {screen}",
      "feedback.mail.screens": "Últimas pantallas: {screens}",
      "feedback.mail.underWay": "En curso: {things}",
      "feedback.mail.session": "una sesión de entrenamiento",
      "feedback.mail.preparing": "preparar partidas para jugar sin conexión",
      "feedback.mail.offline": "sin conexión",
      "feedback.mail.nothing": "nada",
      "feedback.mail.look": "Idioma: español · Tamaño del texto: {size} · Tablero: {board}",
      "feedback.mail.time": "Hora del dispositivo: {time}",
      "feedback.mail.problem": "Problema anotado a las {time}: {problem}",
    },
    en: {
      "feedback.button": "Feedback",
      "feedback.title": "What do you think of Black Pawn?",
      "feedback.lead": "Tell us what you like, what fails or what is missing.",
      "feedback.record": "Record a voice message",
      "feedback.record.hint": "Up to 5 minutes",
      "feedback.recording": "Recording",
      "feedback.stop": "Done",
      "feedback.recorded": "Your message lasts {time}",
      "feedback.recorded.limit": "You reached 5 minutes. What you recorded is ready to send.",
      "feedback.play": "Listen",
      "feedback.playing.stop": "Stop",
      "feedback.again": "Record again",
      "feedback.send": "Send",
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
      "feedback.screen.game": "Game",
      "feedback.screen.setup": "Set up a session",
      "feedback.screen.landing": "Welcome",
      "feedback.screen.theory": "Learn theory",
      "feedback.screen.book": "Where I left the book",
      "feedback.stop.hint": "Your email opens with the recording, ready to send",
      "feedback.time": "{now} of {max}",
      "feedback.remove": "Delete the recording",
      "feedback.write": "Or write it here",
      "feedback.write.only": "Your message",
      "feedback.words": "Add something in writing",
      "feedback.picture.add": "Add a picture of the screen",
      "feedback.picture": "The screen you were on",
      "feedback.picture.see": "See the picture larger",
      "feedback.picture.remove": "Remove the picture",
      "feedback.error.picture": "The picture could not be taken. You can send your message without it.",
      "feedback.includes": "It is sent from your email, with a few lines about the app, your iPhone and the last screens you opened. You can read or delete them there.",
      "feedback.includes.web": "It is sent from your email, with a few lines about the app and the last screens you opened. You can read or delete them there.",
      "feedback.noMail": "The Mail app on this iPhone has no account. The button copies this address: paste it as the recipient in the email app you choose.",
      "feedback.choose": "Copy the address and choose an app",
      "feedback.mail.audio": "My feedback is in the attached recording.",
      "feedback.mail.picture": "My feedback is in the attached picture.",
      "feedback.mail.added": "Added by the app. Delete anything you don't want to send:",
      "feedback.mail.version": "Version: {version}",
      "feedback.mail.phone": "iPhone: {model}",
      "feedback.mail.screen": "Screen: {screen}",
      "feedback.mail.screens": "Last screens: {screens}",
      "feedback.mail.underWay": "In progress: {things}",
      "feedback.mail.session": "a training session",
      "feedback.mail.preparing": "preparing games to play offline",
      "feedback.mail.offline": "offline",
      "feedback.mail.nothing": "nothing",
      "feedback.mail.look": "Language: English · Text size: {size} · Board: {board}",
      "feedback.mail.time": "Time on the device: {time}",
      "feedback.mail.problem": "Problem noted at {time}: {problem}",
    },
  };
  if (L().i18n) L().i18n.register(TEXT);

  // ---------- State ----------

  // view: message | recording | denied. context: where the person was when the message began (contextNow), or null.
  const state = { mailing: false, handle: null, body: null, foot: null, view: "message", busy: false, seconds: 0, atLimit: false, playing: false, text: "", picture: "", large: false, context: null, mail: true, version: "", model: "", error: "", startedAt: 0, ticker: null, typedAt: 0, scrolled: 0 };
  const screens = []; // the last ones opened, by id
  const problems = []; // { at, text }: the last ones since the app started

  const native = () => (root.LudusNative && root.LudusNative.feedback) || null;
  const address = () => String((L().config && L().config.supportEmail) || "").trim();
  const isOpen = () => Boolean(state.handle);

  function clock(seconds) {
    const whole = Math.max(0, Math.round(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }

  // ---------- Where the person was ----------

  function screenName(id) {
    const i18n = L().i18n;
    const nav = { museum: "history" }[id] || id;
    const key = [`feedback.screen.${id}`, `shell.nav.${nav}`, `shell.title.${id}`].find((name) => i18n.has(name));
    return key ? t(key) : id;
  }

  function visited(id) {
    if (!id || screens[screens.length - 1] === id) return;
    screens.push(id);
    if (screens.length > SCREENS_KEPT) screens.shift();
  }

  function noteProblem(text) {
    if (problems.length && problems[problems.length - 1].text === text) return;
    problems.push({ at: Date.now(), text });
    if (problems.length > PROBLEMS_KEPT) problems.shift();
  }

  // Never the words of an error: they may carry an address or a name. Its kind, and the file and line where it happened.
  function noteError(error, file, line) {
    const place = file ? [file, line] : (/([\w.-]+\.js)[^:\s]*:(\d+)/.exec(String((error && error.stack) || "")) || []).slice(1);
    const kind = /^\w{1,40}$/.test(String((error && error.name) || "")) ? error.name : "Error";
    noteProblem([kind, place[0] ? `${String(place[0]).split(/[?#]/)[0].split("/").pop()}:${place[1] || 0}` : ""].filter(Boolean).join(" "));
  }

  function contextNow() {
    const game = L().game;
    const settings = L().Settings;
    const ask = (fn, otherwise) => {
      try {
        return fn();
      } catch (error) {
        return otherwise;
      }
    };
    return {
      screens: screens.slice(),
      session: ask(() => game.isActive(), false),
      preparing: ask(() => Boolean(game.offline.job()), false),
      offline: Boolean(root.navigator && root.navigator.onLine === false),
      size: ask(() => settings.textScale(), 1),
      board: ask(() => settings.get("board.theme"), ""),
      at: Date.now(),
      problems: problems.slice(),
    };
  }

  const nothingMade = () => !state.seconds && !state.picture && !state.text;

  function letGoIfEmpty() {
    if (nothingMade()) state.context = null;
  }

  // ---------- The message ----------

  function webVersion() {
    const meta = root.document.querySelector('meta[name="ludus-version"]');
    return `web ${meta ? meta.getAttribute("content") : ""}`.trim();
  }

  function contextLines(context) {
    const locale = L().i18n.lang();
    const time = (at, options) => new Date(at).toLocaleString(locale, options);
    const names = context.screens.map(screenName);
    const things = ["session", "preparing", "offline"].filter((key) => context[key]).map((key) => t(`feedback.mail.${key}`));
    return [
      t("feedback.mail.version", { version: state.version || webVersion() }),
      state.model ? t("feedback.mail.phone", { model: state.model }) : "",
      names.length ? t("feedback.mail.screen", { screen: names[names.length - 1] }) : "",
      names.length > 1 ? t("feedback.mail.screens", { screens: names.join(" > ") }) : "",
      t("feedback.mail.underWay", { things: things.join(", ") || t("feedback.mail.nothing") }),
      t("feedback.mail.look", { size: `${Math.round(context.size * 100)}%`, board: context.board }),
      t("feedback.mail.time", { time: time(context.at, { dateStyle: "medium", timeStyle: "short" }) }),
      ...context.problems.map((problem) => t("feedback.mail.problem", { time: time(problem.at, { timeStyle: "short" }), problem: problem.text })),
    ].filter(Boolean);
  }

  function message() {
    const audio = state.seconds > 0;
    const picture = Boolean(state.picture);
    const words = state.text.trim() || (audio ? t("feedback.mail.audio") : picture ? t("feedback.mail.picture") : "");
    const lines = [words, "", t("feedback.mail.added"), ...contextLines(state.context || contextNow())];
    return { to: address(), subject: t("feedback.mail.subject"), body: lines.join("\n"), audio, picture };
  }

  function mailto(mail) {
    return `mailto:${mail.to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body.replace(/\n/g, "\r\n"))}`;
  }

  // ---------- The page ----------

  function button(kind, label, iconName, onclick, extra) {
    return h("button", Object.assign({ type: "button", class: `btn btn-${kind}`, disabled: state.busy, onclick }, extra), iconName ? icon(iconName, 18) : null, h("span", { class: "btn-label" }, label));
  }

  function copyButton(key, value) {
    return button("secondary", t(key), null, () => {
      const done = (name, kind) => L().ui.toast(t(name), { kind, duration: 3200 });
      const clipboard = root.navigator && root.navigator.clipboard;
      if (!clipboard) return done("feedback.copy.failed", "error");
      return clipboard.writeText(value()).then(() => done("feedback.copied", "success"), () => done("feedback.copy.failed", "error"));
    });
  }

  function addressBlock(key) {
    return h("div", { class: "fb-address" },
      h("p", null, t(key)),
      h("p", { class: "fb-mail" }, address()),
      native() ? null : h("div", { class: "fb-row" }, copyButton("feedback.copy.address", address), copyButton("feedback.copy.message", () => message().body)));
  }

  // The sound: the button to record, the recording under way, the one that is made, or the way to allow the microphone.
  function voice() {
    if (state.view === "recording") {
      return [
        h("div", { class: "fb-live" },
          h("p", { class: "fb-live-label", role: "status" }, h("span", { class: "fb-dot", "aria-hidden": "true" }), t("feedback.recording")),
          h("p", { class: "fb-time", role: "timer", "aria-live": "off" }, t("feedback.time", { now: clock(elapsed()), max: clock(MAX_SECONDS) }))),
        button("primary", t("feedback.stop"), "check", stop, { class: "btn btn-primary btn-lg fb-stop" }),
        state.mail ? h("p", { class: "fb-hint" }, t("feedback.stop.hint")) : null,
      ];
    }
    if (state.view === "denied") {
      return [
        h("p", { class: "fb-lead", role: "status" }, t("feedback.denied")),
        button("secondary", t("feedback.denied.settings"), "settings", () => { native().settings(); show("message"); }),
      ];
    }
    if (state.seconds) {
      return [
        h("p", { class: "fb-lead fb-length", role: "status" }, state.atLimit ? t("feedback.recorded.limit") : t("feedback.recorded", { time: clock(state.seconds) })),
        h("div", { class: "fb-row" },
          button("secondary", t(state.playing ? "feedback.playing.stop" : "feedback.play"), state.playing ? "pause" : "play", togglePlay),
          button("secondary", t("feedback.again"), "refresh", record),
          button("ghost", t("feedback.remove"), "x", removeRecording)),
      ];
    }
    return [
      h("button", { type: "button", class: "fb-record", disabled: state.busy, onclick: record },
        h("span", { class: "fb-mic", "aria-hidden": "true" }, icon("mic", 40)),
        h("span", { class: "fb-record-label" }, t("feedback.record")),
        h("span", { class: "fb-hint" }, t("feedback.record.hint"))),
    ];
  }

  function box() {
    const label = !native() ? "feedback.write.only" : state.seconds || state.view === "recording" ? "feedback.words" : "feedback.write";
    return h("div", { class: "field" },
      h("label", { for: "fb-text" }, t(label)),
      h("textarea", { id: "fb-text", class: "input fb-text", rows: 3, maxlength: MAX_TEXT, oninput: (event) => write(event.target.value), onfocus: () => [100, 300, 600].forEach((ms) => root.setTimeout(makeRoom, ms)), onblur: () => { state.typedAt = Date.now(); } }, state.text));
  }

  function picture() {
    if (!state.picture) return button("ghost", t("feedback.picture.add"), "plus", addPicture, { class: "btn btn-ghost fb-add" });
    return h("div", { class: `fb-picture${state.large ? " is-large" : ""}` },
      h("button", { type: "button", class: "fb-see", "aria-label": t("feedback.picture.see"), "aria-expanded": String(state.large), onclick: () => { state.large = !state.large; paint(); } },
        h("img", { src: state.picture, alt: t("feedback.picture") })),
      h("div", null,
        h("p", null, t("feedback.picture")),
        button("ghost", t("feedback.picture.remove"), "x", removePicture)));
  }

  function foot() {
    const app = native();
    const node = h("div", { class: "fb-foot" },
      app && !state.mail ? addressBlock("feedback.noMail") : null,
      button("primary", t(app && !state.mail ? "feedback.choose" : "feedback.send"), app && !state.mail ? "external" : "arrow-right", send, { class: "btn btn-primary btn-lg fb-send" }),
      h("p", { class: "fb-hint" }, t(app ? "feedback.includes" : "feedback.includes.web")));
    node.hidden = !canSend();
    return node;
  }

  const canSend = () => state.view !== "recording" && Boolean(state.seconds || state.picture || state.text.trim());

  function write(value) {
    state.text = value;
    if (value) state.context = state.context || contextNow();
    else if (state.view !== "recording") letGoIfEmpty();
    // Only the button: painting everything again would take the keyboard away.
    if (state.foot) state.foot.hidden = !canSend();
  }

  function paint() {
    if (!state.body) return;
    const doc = root.document;
    const old = state.body.querySelector("textarea");
    const writing = Boolean(old && doc.activeElement === old) && [old.selectionStart, old.selectionEnd];
    const inside = state.body.contains(doc.activeElement);
    while (state.body.firstChild) state.body.removeChild(state.body.firstChild);
    const app = native();
    state.foot = foot();
    [
      h("p", { class: "fb-lead" }, t("feedback.lead")),
      ...(app ? voice() : []),
      box(),
      app ? picture() : null,
      state.error ? h("p", { class: "field-error", role: "alert" }, t(state.error)) : null,
      state.foot,
      app ? null : addressBlock("feedback.address"),
    ].filter(Boolean).forEach((node) => state.body.appendChild(node));
    // Repainting must not leave the keyboard on something that is gone, nor take it from who is writing.
    if (writing) {
      const field = state.body.querySelector("textarea");
      field.focus();
      if (field.setSelectionRange) field.setSelectionRange(writing[0], writing[1]);
    } else if (inside) {
      state.body.focus({ preventScroll: true });
    }
  }

  function show(view, error) {
    state.view = view;
    state.error = error || "";
    paint();
  }

  // Runs one request to the iPhone at a time; a refusal of the bridge counts as a failure of that request.
  function request(run) {
    if (state.busy) return Promise.resolve(null);
    state.busy = true;
    paint();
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
    state.error = "";
    const here = contextNow();
    const answer = await request(() => native().record(MAX_SECONDS));
    state.seconds = 0; // whatever there was is recorded over
    letGoIfEmpty();
    if (answer.error) {
      show(answer.error === "denied" ? "denied" : "message", answer.error === "denied" ? "" : "feedback.error.record");
      return;
    }
    if (!isOpen()) { // closed while the iPhone was asking for the microphone
      native().discard();
      return;
    }
    state.context = state.context || here;
    state.atLimit = false;
    state.startedAt = Date.now();
    show("recording");
    stopTicker();
    state.ticker = root.setInterval(() => {
      const time = state.body && state.body.querySelector(".fb-time");
      if (time) time.textContent = t("feedback.time", { now: clock(elapsed()), max: clock(MAX_SECONDS) });
    }, 500);
  }

  // The iPhone may end it first (the 5 minutes, a phone call, the app left for another one): it is shown, and opens nothing.
  function recorded(seconds) {
    if (state.view !== "recording") return;
    stopTicker();
    state.seconds = Number(seconds) || 0;
    state.atLimit = state.seconds >= MAX_SECONDS - 1;
    letGoIfEmpty();
    show("message", state.seconds > 0 ? "" : "feedback.error.record");
  }

  // The person's own "Done": the email opens with the recording in it, with no second tap. Without an account in Mail the
  // page says first what the next tap does.
  async function stop() {
    if (state.busy) return;
    const answer = await request(() => native().stop());
    recorded(answer.seconds);
    if (state.seconds > 0 && state.mail && isOpen()) await send();
  }

  function stopPlaying() {
    if (!state.playing) return;
    state.playing = false;
    native().stopPlaying();
  }

  async function togglePlay() {
    if (state.playing) {
      stopPlaying();
      paint();
      return;
    }
    const answer = await request(() => native().play());
    state.playing = !answer.error && isOpen();
    state.error = answer.error ? "feedback.error.play" : "";
    if (!isOpen() && !answer.error) native().stopPlaying();
    paint();
  }

  function removeRecording() {
    stopPlaying();
    state.seconds = 0;
    letGoIfEmpty();
    native().discard();
    show("message");
  }

  // ---------- The picture ----------

  const wait = (ms) => new Promise((resolve) => root.setTimeout(resolve, ms));

  // With the keyboard up the page is shorter and scrolled: the picture waits until its size has been still for a while.
  async function keyboardGone() {
    const size = () => [root.innerHeight, root.visualViewport ? root.visualViewport.height : 0, root.scrollY].join();
    let last = size();
    for (let still = 0, turns = 0; still < 6 && turns < 25; turns += 1) {
      await wait(100);
      const now = size();
      still = now === last && turns > 3 ? still + 1 : 0;
      last = now;
    }
  }

  // The sheet steps aside while the iPhone draws the page; a still of the screen covers it, so nothing is seen to move.
  async function takePicture() {
    const app = native();
    const page = root.document.documentElement;
    await app.freeze();
    page.classList.add("fb-aside");
    try {
      await wait(120);
      return await app.takePicture();
    } finally {
      page.classList.remove("fb-aside");
      await wait(120);
      await app.unfreeze();
    }
  }

  // The one place a picture is taken, and only by the person's tap.
  async function addPicture() {
    if (state.busy) return;
    const here = contextNow();
    const field = state.body.querySelector("textarea");
    if (root.document.activeElement === field) field.blur();
    const typing = Date.now() - state.typedAt < 1500; // the tap on the button may have taken the focus already
    state.error = "";
    const answer = await request(async () => {
      if (typing) await keyboardGone();
      putBack();
      return takePicture();
    });
    state.picture = /^data:image\/jpeg;base64,/.test(answer.picture || "") ? answer.picture : "";
    state.large = false;
    if (state.picture) state.context = state.context || here;
    state.error = state.picture ? "" : "feedback.error.picture";
    paint();
  }

  function removePicture() {
    state.picture = "";
    letGoIfEmpty();
    native().removePicture();
    paint();
  }

  // ---------- Sending ----------

  function forget() {
    state.seconds = 0;
    state.text = "";
    state.picture = "";
    state.context = null;
    native().discard();
    native().removePicture();
  }

  async function send() {
    if (state.busy || !canSend()) return;
    state.error = "";
    const mail = message();
    const app = native();
    if (!app) {
      // Nothing says whether an email program opened: the text stays and the address is in sight.
      state.mailing = true;
      setTimeout(() => { state.mailing = false; }, 2000);
      root.location.href = mailto(mail);
      return;
    }
    stopPlaying();
    const { result } = await request(() => (state.mail ? app.send(mail) : app.share(mail)));
    if (["sent", "saved", "shared"].includes(result)) {
      forget();
      if (state.handle) state.handle.close("sent");
      L().ui.toast(t(`feedback.${result}`), { kind: "success", duration: 4000 });
      return;
    }
    show("message", result === "cancelled" ? "" : "feedback.error.send");
  }

  // ---------- Open and close ----------

  function changed() {
    if (L().bus) L().bus.emit("feedback:changed", { open: isOpen() });
  }

  function closed() {
    const wasRecording = state.view === "recording";
    if (native()) putBack();
    stopTicker();
    stopPlaying();
    state.handle = null;
    state.body = null;
    state.foot = null;
    state.view = "message";
    if (wasRecording) native().stop().then((answer) => { state.seconds = Number(answer && answer.seconds) || 0; }, () => {}).then(letGoIfEmpty);
    changed();
  }

  async function open() {
    if (isOpen() || state.busy) return;
    const app = native();
    const router = L().router;
    state.scrolled = root.scrollY || 0;
    visited((router && router.current && router.current()) || "");
    letGoIfEmpty();
    state.view = "message";
    state.error = "";
    state.playing = false;
    state.atLimit = false;
    state.large = false;
    state.body = h("div", { class: "fb-body", tabindex: "-1" });
    paint();
    state.handle = L().ui.sheet({
      title: t("feedback.title"),
      size: "sm",
      className: "fb-sheet",
      body: state.body,
      // On the iPhone the sheet as a whole: the keyboard would cover the button to record.
      initialFocus: app ? state.body : state.body.querySelector("textarea"),
      onClose: closed,
    });
    changed();
    if (!app) return;
    try {
      const status = await app.status();
      const mail = status.mail !== false;
      state.version = String(status.version || "");
      state.model = String(status.model || "");
      if (mail !== state.mail) {
        state.mail = mail;
        paint();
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

  // The iPhone scrolls the page behind the sheet to make room for the keyboard: it goes back where the person left it.
  function putBack() {
    if (root.scrollTo && root.scrollY !== state.scrolled) root.scrollTo({ top: state.scrolled, behavior: "instant" });
  }

  // With the keyboard up, the box goes to the top of what is left, so the button under it is in sight too.
  function makeRoom() {
    const field = state.body && state.body.querySelector(".field");
    const scroller = state.body && state.body.closest(".modal-body");
    if (!field || !scroller || !field.contains(root.document.activeElement)) return;
    scroller.scrollTop += field.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  }

  function mount() {
    root.document.querySelectorAll("[data-feedback-open]").forEach((node) => node.addEventListener("click", open));
    label();
    if (L().bus) {
      L().bus.on("language:changed", label);
      L().bus.on("screen:changed", (event) => visited(event && event.id));
      // Only the app's own fixed sentences: one with a name or a number filled in is left out.
      L().bus.on("toast:shown", (event) => { if ((event.kind === "error" || event.kind === "warn") && L().i18n.isFixed(event.message)) noteProblem(event.message); });
    }
    if (root.addEventListener) {
      root.addEventListener("error", (event) => { if (event.error || event.filename) noteError(event.error, event.filename, event.lineno); });
      root.addEventListener("unhandledrejection", (event) => noteError(event.reason));
    }
    const app = native();
    if (!app) return;
    app.discard(); // what a page that was reloaded left behind
    app.removePicture();
    app.onEvent((event) => {
      if (event.type === "recorded") recorded(event.seconds);
      if (event.type === "played" && state.playing) {
        state.playing = false;
        paint();
      }
    });
  }

  // The browser treats the email link as leaving the page, and app.js must not ask about the session then.
  const isMailing = () => state.mailing;

  return { mount, open, isOpen, isMailing, TEXT, MAX_SECONDS, _state: state, _mailto: mailto, _noteError: noteError };
});
