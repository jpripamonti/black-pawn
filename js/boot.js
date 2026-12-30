// Black Pawn - boot guards. A tiny, synchronous, same-origin classic script
// loaded from <head> BEFORE the stylesheets and the app (CSP: script-src 'self',
// so no inline script is needed). It runs before the first paint and only sets
// attributes on <html> that css/system.css and css/shell.css react to:
//
//   data-returning    a visitor who has been here before (localStorage
//                     "ludus.seen.v1", the same key app.js writes when the landing
//                     page was shown): CSS never paints the first-visit hero for
//                     them, so there is no flash of the marketing page and no
//                     layout jump when the router mounts Home.
//   data-framed       the page is inside another page's frame: the app is hidden
//                     (clickjacking). frame-ancestors cannot be sent from a <meta>
//                     CSP and top navigation is blocked by modern browsers, so
//                     hiding is the defence that works everywhere, sandboxed
//                     frames included. A link opens the app in its own tab.
//   data-unsupported  the browser lacks what the app needs (CSS :has() and
//                     container queries, which also imply the JavaScript syntax the
//                     other files use: a browser older than that throws a
//                     SyntaxError and would show a blank page). A friendly notice
//                     replaces the page.
//
// Written in ES5 on purpose: this is the one file an old browser must still be able
// to parse. It never throws and never touches the network.
(function () {
  "use strict";

  var root = document.documentElement;

  function flag(name) {
    try { root.setAttribute("data-" + name, ""); } catch (error) { /* a missing flag only costs a cosmetic flash */ }
  }

  function storedValue(key) {
    try { return window.localStorage.getItem(key); } catch (error) { return null; }
  }

  // The very rule of Ludus.i18n (js/ludus.js: normalizeLanguage, languageFromBrowserList and detectInitialLanguage), copied
  // because this file runs before any module and cannot import: a stored choice wins (in any case; a code the app does not have
  // means Spanish, the app's default); otherwise the first entry of the browser's list that the app speaks decides, and a
  // list with none of them (or an empty one) gets English. scripts/tests/boot.test.js runs both
  // implementations over the same table of inputs and fails when they disagree: change them together.
  var LANGUAGES = ["es", "en", "pt", "fr", "de", "it", "ru"];

  function normalizeLanguage(value) {
    var lower = String(value || "").toLowerCase();
    return LANGUAGES.indexOf(lower) >= 0 ? lower : "es";
  }

  function languageFromBrowserList(list) {
    var languages = Array.isArray(list) ? list : [];
    for (var i = 0; i < languages.length; i += 1) {
      var code = String(languages[i] || "").toLowerCase().split(/[-_]/)[0];
      if (LANGUAGES.indexOf(code) >= 0) return code;
    }
    return "en";
  }

  function language() {
    var stored = storedValue("ludus.language");
    if (stored) return normalizeLanguage(stored);
    try {
      var nav = window.navigator || {};
      return languageFromBrowserList(Array.isArray(nav.languages) && nav.languages.length ? nav.languages : [nav.language]);
    } catch (error) {
      return "en";
    }
  }

  var TEXT = {
    es: {
      unsupportedTitle: "Tu navegador es demasiado viejo para Black Pawn",
      unsupportedBody: "Para entrenar necesitás una versión reciente de Chrome, Edge, Firefox o Safari (Safari 16 o más nuevo, Chrome 105, Firefox 121). Actualizalo y volvé a abrir esta página: tu progreso, si lo hubiera, sigue guardado en este dispositivo.",
      framedTitle: "Black Pawn se abre en su propia pestaña",
      framedBody: "Por seguridad la app no se muestra dentro de otra página.",
      framedLink: "Abrir Black Pawn"
    },
    en: {
      unsupportedTitle: "Your browser is too old for Black Pawn",
      unsupportedBody: "To train you need a recent version of Chrome, Edge, Firefox or Safari (Safari 16 or newer, Chrome 105, Firefox 121). Update it and open this page again: your progress, if any, is still saved on this device.",
      framedTitle: "Black Pawn opens in its own tab",
      framedBody: "For your safety the app is not shown inside another page.",
      framedLink: "Open Black Pawn"
    },
    pt: {
      unsupportedTitle: "Seu navegador é antigo demais para o Black Pawn",
      unsupportedBody: "Para treinar, você precisa de uma versão recente do Chrome, Edge, Firefox ou Safari (Safari 16 ou mais novo, Chrome 105, Firefox 121). Atualize e abra esta página de novo: seu progresso, se houver, continua salvo neste aparelho.",
      framedTitle: "O Black Pawn abre na própria aba",
      framedBody: "Por segurança, o app não aparece dentro de outra página.",
      framedLink: "Abrir o Black Pawn"
    },
    fr: {
      unsupportedTitle: "Ton navigateur est trop ancien pour Black Pawn",
      unsupportedBody: "Pour t’entraîner, il te faut une version récente de Chrome, Edge, Firefox ou Safari (Safari 16 ou plus récent, Chrome 105, Firefox 121). Mets-le à jour et rouvre cette page : tes progrès, s’il y en a, sont toujours enregistrés sur cet appareil.",
      framedTitle: "Black Pawn s’ouvre dans son propre onglet",
      framedBody: "Par sécurité, l’application ne s’affiche pas dans une autre page.",
      framedLink: "Ouvrir Black Pawn"
    },
    de: {
      unsupportedTitle: "Dein Browser ist zu alt für Black Pawn",
      unsupportedBody: "Zum Trainieren brauchst du eine aktuelle Version von Chrome, Edge, Firefox oder Safari (Safari 16 oder neuer, Chrome 105, Firefox 121). Aktualisiere ihn und öffne diese Seite noch einmal: Dein Fortschritt, falls vorhanden, ist weiterhin auf diesem Gerät gespeichert.",
      framedTitle: "Black Pawn öffnet sich in einem eigenen Tab",
      framedBody: "Zu deiner Sicherheit wird die App nicht innerhalb einer anderen Seite angezeigt.",
      framedLink: "Black Pawn öffnen"
    },
    it: {
      unsupportedTitle: "Il tuo browser è troppo vecchio per Black Pawn",
      unsupportedBody: "Per allenarti serve una versione recente di Chrome, Edge, Firefox o Safari (Safari 16 o successivo, Chrome 105, Firefox 121). Aggiornalo e riapri questa pagina: i tuoi progressi, se ce ne sono, restano salvati su questo dispositivo.",
      framedTitle: "Black Pawn si apre in una scheda tutta sua",
      framedBody: "Per sicurezza l’app non viene mostrata dentro un’altra pagina.",
      framedLink: "Apri Black Pawn"
    },
    ru: {
      unsupportedTitle: "Ваш браузер слишком старый для Black Pawn",
      unsupportedBody: "Для тренировок нужна свежая версия Chrome, Edge, Firefox или Safari (Safari 16 или новее, Chrome 105, Firefox 121). Обновите браузер и снова откройте эту страницу: ваш прогресс, если он был, по-прежнему сохранён на этом устройстве.",
      framedTitle: "Black Pawn открывается в отдельной вкладке",
      framedBody: "В целях безопасности приложение не показывается внутри другой страницы.",
      framedLink: "Открыть Black Pawn"
    }
  };

  // The notice is built with the DOM and styled through the CSSOM (allowed under any
  // style-src), so it still looks right when the stylesheets did not load or parse.
  function showNotice(kind, link) {
    function build() {
      try {
        if (document.getElementById("boot-notice")) return;
        var copy = TEXT[language()];
        var box = document.createElement("div");
        box.id = "boot-notice";
        box.setAttribute("role", kind === "framed" ? "note" : "alert");
        box.style.cssText = "box-sizing:border-box;max-width:36rem;margin:0 auto;padding:48px 20px;color:#12151c;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-align:center";
        var title = document.createElement("h1");
        title.style.cssText = "margin:0 0 12px;font-size:22px;line-height:1.25;color:#1d3fd0";
        title.appendChild(document.createTextNode(copy[kind + "Title"]));
        var body = document.createElement("p");
        body.style.cssText = "margin:0 0 20px";
        body.appendChild(document.createTextNode(copy[kind + "Body"]));
        box.appendChild(title);
        box.appendChild(body);
        if (link) {
          var a = document.createElement("a");
          a.href = link;
          a.target = "_blank";
          a.rel = "noopener";
          a.style.cssText = "display:inline-block;padding:12px 20px;border-radius:10px;background:#d4331c;color:#ffffff;font-weight:700;text-decoration:none";
          a.appendChild(document.createTextNode(copy.framedLink));
          box.appendChild(a);
        }
        document.body.insertBefore(box, document.body.firstChild);
      } catch (error) { /* the page stays hidden, which is the safe outcome */ }
    }
    if (document.body) build();
    else if (document.addEventListener) document.addEventListener("DOMContentLoaded", build);
  }

  // ---- Clickjacking -------------------------------------------------------
  var framed = false;
  try { framed = window.top !== window.self; } catch (error) { framed = true; }
  if (framed) {
    flag("framed");
    var href = "";
    // The app's own address, without a route: an attacker's frame must not choose the screen the person lands on.
    try { href = window.self.location.href.split("#")[0]; } catch (error) { href = ""; }
    // css/system.css hides everything in <body> but this notice while data-framed is set.
    showNotice("framed", href);
    return;
  }

  // ---- Returning visitors -------------------------------------------------
  var seen = storedValue("ludus.seen.v1");
  var returning = !!(seen && seen !== "0" && seen !== "false" && seen !== "null");
  if (returning) {
    flag("returning");
    // If the app has not shown any screen after a long while (a script failed or the network is very slow) the page must not stay
    // a skeleton for ever: give the static landing back. A late start still wins: the router sets body[data-screen] and hides it.
    window.setTimeout(function () {
      try {
        if (!document.body || !document.body.hasAttribute("data-screen")) root.removeAttribute("data-returning");
      } catch (error) { /* nothing to undo */ }
    }, 12000);
  }

  // ---- The static landing is in Spanish ------------------------------------
  // Anybody else would read it for a moment before the app paints it in their language: css/system.css keeps it blank until
  // the app shows its first screen (body[data-screen]), or for 4 seconds at most if a script failed.
  if (language() !== "es") {
    flag("translating");
    window.setTimeout(function () {
      try { root.removeAttribute("data-translating"); } catch (error) { /* nothing to undo */ }
    }, 4000);
  }

  // ---- The texts of a translated language ------------------------------------
  // js/lang/<code>.js has to be there before the app's first screen, and only this language's: written into the page, it
  // loads in order with the other scripts. Without it (no connection) the app starts in English and asks again (app.js).
  if (language() !== "es" && language() !== "en" && !framed) {
    try {
      var own = document.currentScript && document.currentScript.getAttribute("src") || "";
      var stamp = own.indexOf("?") >= 0 ? own.slice(own.indexOf("?")) : "";
      document.write('<script src="js/lang/' + language() + ".js" + stamp + '"><\/script>');
    } catch (error) { /* the app asks for it when it starts */ }
  }

  // ---- A press before the app is ready --------------------------------------
  // The landing's button is in the page before the scripts are: on a slow connection the press would be lost. It is kept,
  // the button shows that it is working, and app.js starts as soon as it can.
  if (!returning && document.addEventListener) {
    document.addEventListener("click", function (event) {
      if (window.LudusAppReady) return;
      var button = document.getElementById("landing-start-btn");
      if (!button || !event.target || !button.contains(event.target)) return;
      button.setAttribute("aria-busy", "true");
      window.LudusEarlyStart = true;
    }, true);
  }

  // ---- Browser baseline ---------------------------------------------------
  var supported = false;
  try {
    supported = !!(window.Promise && window.fetch && window.CSS && typeof window.CSS.supports === "function" &&
      window.CSS.supports("selector(:has(*))") && window.CSS.supports("container-type", "inline-size"));
  } catch (error) { supported = false; }
  if (!supported) {
    flag("unsupported");
    showNotice("unsupported", "");
  }
})();
