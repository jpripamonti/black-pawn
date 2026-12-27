// The Android app's wording: the iPhone app's (ios/texts.js, loaded before this one) with this device's words, plus what is
// different here. scripts/tests/android-app.test.js fails when a text still names the iPhone, iCloud or the App Store.
(function (root) {
  "use strict";

  const words = {
    es: (text) => text.replace(/la App Store/g, "Google Play").replace(/iPhone/g, "dispositivo"),
    en: (text) => text.replace(/the App Store/g, "Google Play").replace(/iPhone/g, "device"),
  };

  const own = {
    es: {
      "account.sub": "Tu progreso se guarda en este dispositivo y, si la tenés activada, en la copia de seguridad de Android. También podés descargar una copia.",
      "account.privacy.1": "En este dispositivo: tus perfiles, tu progreso y tus ajustes. Si tenés activada la copia de seguridad de Android, también van en ella.",
      "feedback.denied": "El dispositivo no le permite usar el micrófono a Black Pawn. Podés activarlo en Ajustes, dentro de Permisos, o escribirnos.",
      "feedback.denied.settings": "Abrir Ajustes",
      "feedback.shared": "Tu mensaje pasó a la otra app. Si no lo enviaste, buscalo ahí.",
      "feedback.saved": "Tu mensaje quedó en los borradores de tu correo.",
      "feedback.includes": "Se envía desde tu correo, con unas líneas sobre la app, tu dispositivo y las últimas pantallas que abriste. Ahí podés leerlas o borrarlas.",
      "feedback.noMail": "Este dispositivo no tiene una app de correo. El botón copia esta dirección: pegala como destinatario en la app que elijas.",
      "feedback.mail.phone": "Dispositivo: {model}",
    },
    en: {
      "account.sub": "Your progress is saved on this device and, if you have it turned on, in Android's backup. You can also download a copy.",
      "account.privacy.1": "On this device: your profiles, your progress and your settings. If you have Android's backup turned on, they go in it too.",
      "feedback.denied": "The device does not let Black Pawn use the microphone. You can turn it on in Settings, under Permissions, or write to us.",
      "feedback.denied.settings": "Open Settings",
      "feedback.shared": "Your message went to the other app. If you did not send it, look for it there.",
      "feedback.saved": "Your message is in the drafts of your email.",
      "feedback.includes": "It is sent from your email, with a few lines about the app, your device and the last screens you opened. You can read or delete them there.",
      "feedback.noMail": "This device has no email app. The button copies this address: paste it as the recipient in the app you choose.",
      "feedback.mail.phone": "Device: {model}",
    },
  };

  root.LUDUS_ANDROID_TEXTS = {};
  ["es", "en"].forEach((lang) => {
    const texts = {};
    Object.keys(root.LUDUS_IOS_TEXTS[lang]).forEach((key) => { texts[key] = words[lang](root.LUDUS_IOS_TEXTS[lang][key]); });
    root.LUDUS_ANDROID_TEXTS[lang] = Object.assign(texts, own[lang]);
  });
})(window);
