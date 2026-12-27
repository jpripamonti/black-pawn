// Fills the Android app (android/) with the files the website publishes, plus its own wording and its bridge.
//
// Usage: node scripts/build-android.js     then build android/ (docs/ANDROID_APP.md).
// The output, android/app/src/main/assets/public, is git-ignored: run this again after any change to the web files.

"use strict";

const path = require("path");
const ios = require("./build-ios.js");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "android", "app", "src", "main", "assets", "public");
// The texts come from the iPhone's, and native.js is the page's side of both apps.
const OWN = { "ios-texts.js": "ios/texts.js", "texts.js": "android/texts.js", "host.js": "android/host.js", "native.js": "ios/native.js" };

const build = (out) => ios.build(out || OUT, OWN);

module.exports = { build };

if (require.main === module) console.log(`Android app files written to ${path.relative(ROOT, build())}`);
