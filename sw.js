// Black Pawn service worker: offline app shell + a cache for the chess engine.
//
// Three kinds of requests, three policies (docs/ARCHITECTURE.md section 16):
//
//   1. Navigations (the page itself): served from the precache, NEVER waiting for
//      the network. The shell in CACHE_NAME is index.html of the same build as the
//      scripts it names (their ?v=<hash> URLs are in the same cache), so the page
//      can never run one version's HTML with another version's code, and a dead
//      network (Wi-Fi with no internet, a tunnel that accepts connections and never
//      answers) costs nothing. Freshness comes from the service worker update, not
//      from the page request: every navigation checks for a new sw.js (at most one
//      check per UPDATE_CHECK_MS), a new build installs in the background and waits;
//      the page offers "Update ready - reload" and sends { type: "SKIP_WAITING" } when
//      the person agrees (js app.js registerServiceWorker). Nothing swaps under a
//      running session: there is no automatic skipWaiting.
//   2. The engine (vendor/*.js and *.wasm, 7.3 MB, unversioned file names): its OWN
//      cache, ENGINE_CACHE, named after the SHA-256 of the engine files. A deploy that
//      does not touch the engine keeps it (and offline play keeps the strong engine);
//      one that does gets a new name and the old cache is deleted on activate. Only
//      bytes whose SHA-256 is listed in ENGINE_FILES are ever stored or served, so a
//      stale HTTP-cache copy, a half-deployed site or a tampered file is refused
//      (the page then falls back to the built-in engine) instead of pinned forever.
//   3. Everything else that is ours: precached files (CORE_ASSETS, cache-first) and,
//      on demand, files under assets/, js/data/ and js/lang/ (bounded, same-origin 200
//      responses only, no odd query strings). A translation (js/lang/<code>.js) is kept
//      for whoever reads it: a new build downloads again, while it installs, the ones the
//      old build had. Anything else is not intercepted at all.
//
// Only caches whose name starts with CACHE_PREFIX are ever deleted: on a GitHub Pages
// user site every project shares one origin and one Cache Storage.
//
// The constants below marked "generated" are written by scripts/generate-version.js
// (content hash of everything the app loads); do not edit them by hand.

const CACHE_PREFIX = "ludus-scaccorum-";
const STATIC_PREFIX = `${CACHE_PREFIX}static-`;
const ENGINE_PREFIX = `${CACHE_PREFIX}engine-`;

// generated
const CACHE_NAME = "ludus-scaccorum-static-a68c297b8e88";
// generated
const ENGINE_CACHE = "ludus-scaccorum-engine-64d9ab68faad";
// generated: SHA-256 of every engine file this build was made for
const ENGINE_FILES = {
  "vendor/stockfish-18-lite-single.js": "2278005057f381491f1c9bb3e44c9f5920b3a00bef9759e33cc6582769a1f1fe",
  "vendor/stockfish-18-lite-single.wasm": "a8fbc05ec6920b56d7485826dcb02c5ffd2826bcbf751cf973046f237a9096f1",
};
// generated
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./js/boot.js?v=a68c297b8e88",
  "./styles.css?v=a68c297b8e88",
  "./css/system.css?v=a68c297b8e88",
  "./css/shell.css?v=a68c297b8e88",
  "./css/board.css?v=a68c297b8e88",
  "./css/coach.css?v=a68c297b8e88",
  "./css/home.css?v=a68c297b8e88",
  "./css/classics.css?v=a68c297b8e88",
  "./css/notebook.css?v=a68c297b8e88",
  "./css/progress.css?v=a68c297b8e88",
  "./css/museum.css?v=a68c297b8e88",
  "./css/settings.css?v=a68c297b8e88",
  "./css/account.css?v=a68c297b8e88",
  "./css/openings.css?v=a68c297b8e88",
  "./css/theory.css?v=a68c297b8e88",
  "./css/book.css?v=a68c297b8e88",
  "./css/practice.css?v=a68c297b8e88",
  "./css/feedback.css?v=a68c297b8e88",
  "./css/large-text.css?v=a68c297b8e88",
  "./config.js?v=a68c297b8e88",
  "./js/ludus.js?v=a68c297b8e88",
  "./js/chess.js?v=a68c297b8e88",
  "./js/pgn.js?v=a68c297b8e88",
  "./js/engine.js?v=a68c297b8e88",
  "./js/scoring.js?v=a68c297b8e88",
  "./js/insights.js?v=a68c297b8e88",
  "./js/concepts.js?v=a68c297b8e88",
  "./js/settings.js?v=a68c297b8e88",
  "./js/profile.js?v=a68c297b8e88",
  "./js/facts.js?v=a68c297b8e88",
  "./js/reader.js?v=a68c297b8e88",
  "./js/audio.js?v=a68c297b8e88",
  "./js/auth.js?v=a68c297b8e88",
  "./js/classics.js?v=a68c297b8e88",
  "./js/daily.js?v=a68c297b8e88",
  "./js/recent.js?v=a68c297b8e88",
  "./js/openings.js?v=a68c297b8e88",
  "./js/theory.js?v=a68c297b8e88",
  "./js/ui/kit.js?v=a68c297b8e88",
  "./js/ui/shell.js?v=a68c297b8e88",
  "./js/ui/board.js?v=a68c297b8e88",
  "./js/ui/coach.js?v=a68c297b8e88",
  "./js/ui/home.js?v=a68c297b8e88",
  "./js/ui/classics.js?v=a68c297b8e88",
  "./js/ui/notebook.js?v=a68c297b8e88",
  "./js/ui/progress.js?v=a68c297b8e88",
  "./js/ui/museum.js?v=a68c297b8e88",
  "./js/ui/settings.js?v=a68c297b8e88",
  "./js/ui/account.js?v=a68c297b8e88",
  "./js/ui/practice-board.js?v=a68c297b8e88",
  "./js/ui/openings.js?v=a68c297b8e88",
  "./js/ui/theory.js?v=a68c297b8e88",
  "./js/ui/book.js?v=a68c297b8e88",
  "./js/ui/feedback.js?v=a68c297b8e88",
  "./app.js?v=a68c297b8e88",
  "./js/data/classics.data.js?v=a68c297b8e88",
  "./js/data/daily.data.js?v=a68c297b8e88",
  "./js/data/ideas.data.js?v=a68c297b8e88",
  "./js/data/openings.data.js?v=a68c297b8e88",
  "./js/data/theory.data.js?v=a68c297b8e88",
  "./manifest.json",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png",
  "./assets/brand/logo.svg",
  "./assets/landing/board.svg",
  "./assets/brand/favicon.svg",
  "./assets/fonts/inter-latin-wght.woff2",
  "./assets/fonts/inter-latin-ext-wght.woff2",
  "./assets/pieces/cburnett/bB.svg",
  "./assets/pieces/cburnett/bK.svg",
  "./assets/pieces/cburnett/bN.svg",
  "./assets/pieces/cburnett/bP.svg",
  "./assets/pieces/cburnett/bQ.svg",
  "./assets/pieces/cburnett/bR.svg",
  "./assets/pieces/cburnett/wB.svg",
  "./assets/pieces/cburnett/wK.svg",
  "./assets/pieces/cburnett/wN.svg",
  "./assets/pieces/cburnett/wP.svg",
  "./assets/pieces/cburnett/wQ.svg",
  "./assets/pieces/cburnett/wR.svg",
];

// generated: the SHA-256 of the precached files and of the translations
const FILE_HASHES = {
  "app.js": "6feae8824a7505f663618762e65799fc1c0172f27a02e99ca4e65ce7f7bea225",
  "assets/brand/favicon.svg": "ef4a479437758f93aefe16c6494938aeb08365013f3d52953665b9a6c17c59ac",
  "assets/brand/logo.svg": "e3932316cb2314fdfd281832d800d173d228403b05c284c8ed4abc2b8a2682ee",
  "assets/fonts/inter-latin-ext-wght.woff2": "34b9c504cab7a73e37b746343a449132e56cf7b5481af2cb81dc74dcff25c956",
  "assets/fonts/inter-latin-wght.woff2": "3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62",
  "assets/icons/apple-touch-icon.png": "aec84fab701220ae07a9753cb46bf35be06d15ca9b7699a308ef62321eaff374",
  "assets/icons/icon-192.png": "74beb3a7eefaff86f402e4814c884b35aef1f675136f4f42c9099f94c21cdab3",
  "assets/icons/icon-512.png": "06b522fe05dc5937ccc4a4fbe4b3b37310b163f69744688654a9e8aee06563e5",
  "assets/icons/icon-maskable-512.png": "2a734a322394f49d018961472fb5dfe05a1dd3af5287b40fe568a197c3e941cd",
  "assets/landing/board.svg": "431fc9e77f6185886dc6e0602b9bc6397907e130b27a2d49fa950bcd87629d2c",
  "assets/pieces/cburnett/bB.svg": "77e9debfa5cb8052a096affd49d5d4d842313ccd5194d5a85e38b8a7831885bf",
  "assets/pieces/cburnett/bK.svg": "c5f22c235fb93f2c9d8cf5780117400a7efbf2cfd87cee1b89abde6b85105a0c",
  "assets/pieces/cburnett/bN.svg": "d0665564eaca328636763844a9ba4b16b3adfb85e2996ac9c3c3bc45dc38270b",
  "assets/pieces/cburnett/bP.svg": "09539f32260765e6626c4653978aeeb166c7107854a03de37cd23c77f5ec6e6a",
  "assets/pieces/cburnett/bQ.svg": "5abdb5aa2b31ffd8cee9f5000af841e343be1fa4653ca8708074c655a7bd4332",
  "assets/pieces/cburnett/bR.svg": "c33a3d54113a71ed96eebe1d1ca22b8a9e330fc24f01c3f31aaa7841dde6fe9b",
  "assets/pieces/cburnett/wB.svg": "b7d1a118f4cfa74190ebf7f68dd88f4020072821e2c49236b0796766b34e159d",
  "assets/pieces/cburnett/wK.svg": "bc7274dd13ea2cd49f5a800237d862c36aaec68083232c6b78bb409a3c7c66f4",
  "assets/pieces/cburnett/wN.svg": "68b788d7c33b82d527acdac50f80d86b1a0c8c7e6743e498c9fbf230ea375650",
  "assets/pieces/cburnett/wP.svg": "0596b7ce6f71517800b5103f4ab0370d479e6d66e69c1411f27490d20772e8d6",
  "assets/pieces/cburnett/wQ.svg": "79c9227e85d35d7daa1d00ce05934179e5386f146792f6641ab2ea6ba67b3538",
  "assets/pieces/cburnett/wR.svg": "e9e95adce364f5d8c03c6dc4da9a9f84f55ec164b209102d46f7e6f5872ca5c7",
  "config.js": "cbb6f7377454edf1380e7a69c3d0365656e4a4296d1d9a697eed44e2a08e61a9",
  "css/account.css": "926b1e93165c0fe6f947a6254510c061e2ccd8feaafe61a3c2e4ccff7d5762d5",
  "css/board.css": "40c6c80bde473487de83ef9c14a666f8df53e0cb0f102e245d6768928fb05809",
  "css/book.css": "7aca7553393295ea3dbed428c8839b1f13d58c21a791fb662ab16bf01d6c24ae",
  "css/classics.css": "91b1b51ca714cead5c689bc963813e44fd995ed2b39d2540d76e7be278708d8a",
  "css/coach.css": "f055886184236a8642e6569fa85fa3cd64bf51c62317e793d701184c6bb80e05",
  "css/feedback.css": "b796abfbe1a10a115b6140ba89fbd1c14bf4466a96dc68fdbbfd42399e77f5c6",
  "css/home.css": "b26001232ac09c5149cf99f244b78183c4591d4310f3fb9bb530e1e554830e2f",
  "css/large-text.css": "b178183c4374ada31b006e88a697fb5a81602401c4cd5a8717803a77abfff9a3",
  "css/museum.css": "d8f69b37aedb6f53a8faa49d65bfe36a99b8f208024aa00b3774ffa235886e7a",
  "css/notebook.css": "239bf8a10cbe2eb77d5d786c07d4ee9659b6afe12ff067d72d7bb74cbb0ad5f0",
  "css/openings.css": "d9b2a4a0ce6ea0f993440712c03e58909fd3ab484afaf99d7239ce00f3d05060",
  "css/practice.css": "865367e5f40da5e88aca59cc49451fcd2dc0524fc858ef4a692433f1bf584a35",
  "css/progress.css": "11b9a5c91e73f107f8fae86d2db40270a18dd0c291c332d054be18fe7c20780e",
  "css/settings.css": "de9808cda658cf1ae60090ecd4dfbb7df9b72c0517de6502e72fce1128cf9e11",
  "css/shell.css": "b0eed0c3f959660c2768f3253d44ca50e9010065438454d07bb69dad25623ff9",
  "css/system.css": "a66ce2677e72d85a53a0a6b62cfc285cd21753fcee5971bde723069bbf424254",
  "css/theory.css": "903c95017b89a450b470099a076ff01841056d4ad78bd6cbb6a641f568a09e0a",
  "js/audio.js": "343a16407a55b2d537144bd72f58029db5bd31b8ece3cde32037d2bb2c428bde",
  "js/auth.js": "bf270a8c26f174d090c7352fe0b78569f02e9bb49c301bc2b1a172206418d636",
  "js/boot.js": "ec623fad86d1fe57cfe63126e34e89f317a097b79553ee2bcd6a73d17546b943",
  "js/chess.js": "b85091aa70a20d9c79f7accef076fc56e61b2a0a31e1114bb3cde2aab0aed12c",
  "js/classics.js": "b4d426ae677d43953c4fd54f785a9203f1a93795c6d58bac0f43d81b3046ccf3",
  "js/concepts.js": "eb6f0eb7bac5e23787e76f58b74ce3a4396e3e22c31ff837ca2e338baf6f0e0a",
  "js/daily.js": "ddf8016134ace3b1d4cd0a691717913bf863a7bc7ae642f0558ac5ba2d57c991",
  "js/data/classics.data.js": "251981a92aab016da25e5293501ef8844d68d8a0f1ddcafc4fdb7184dc439586",
  "js/data/daily.data.js": "595833ff19ace0c16fd352853ceb06daf4ffa73fb70578e40c41e9231396a34c",
  "js/data/ideas.data.js": "8ccf394744f33343391a936f601c6bd23726c17e510080bb1a57f9ed36e9b90a",
  "js/data/openings.data.js": "d542063c8db524d99ecf17217a739e393079ebb75a0979e241f30d8ac2853d17",
  "js/data/theory.data.js": "a0fc56f216550a2532f6a948b5e8a4f06441bc1ab09b2e7817af686d2e56fb19",
  "js/engine.js": "ec42f3969f8f35e60836014e7f99ba4c5c63a1bb1c7303b9e7baf93344543e8e",
  "js/facts.js": "d6c1fe24434b8604fa940daf1b11725fdd31d2defc81ba44bedcf911d030b816",
  "js/insights.js": "e72d909b606c4e366dfc4a530eb026b6ad405e9b010d78777fee2d2ee3ac64b0",
  "js/lang/de.js": "fb168289139d6b47811dd2cc22fbd944f2a1bf0761edf3959b01cc11c0e3579e",
  "js/lang/fr.js": "ab9c327b08e6d2e51392dd5cc77aedae6a74a93c291740fe72084737e8a55337",
  "js/lang/it.js": "d06922db57102bfcce0dea82a0530317c4e207833534d6f0c174c750bc17431a",
  "js/lang/pt.js": "db99a2c7d1a7543f8fef02c20dcea502f21a9d46d6ef9abed9845c8efe5656bf",
  "js/lang/ru.js": "1a7b1170cbcdeb608eb4341aac7db45bb9eddf3fe136b4bf3006747c94f8ccc1",
  "js/ludus.js": "f1382116f6941d65e63ee4349622a6cf1852bcd0063a810619cc3c3b1c8b3904",
  "js/openings.js": "5ad90df7a4467157441ec09d74d1826d429e335b9b11392e1b179c0866403217",
  "js/pgn.js": "524b9b30614e1e0877325c3f9896d6085fb8ffa3fe73fbb4e9fa3d3c1f620503",
  "js/profile.js": "ee9f5126fd06a00f2ab2cb32702e3b71ce23ed229c0191bc84bde5968d9678a2",
  "js/reader.js": "a944ac299511300428e37ed3139dadaca4352a438f4f2322cacd47dd74a0e7d9",
  "js/recent.js": "c49fa4a7d97055f93038a33dceba93fdc3c1343702ceb7170f5e216602e3ce59",
  "js/scoring.js": "69dbe6bfc2b9640be9edd67deca4cd1aac7f626e6442b34de581ff8690e8abca",
  "js/settings.js": "617c67298b0cafaf77d174f46fb9890c7771560b11450f70366cbb486b3457a7",
  "js/theory.js": "65a4399e73bdb91c5a7d2e17d95787608d1baffffd9f3ed186ee01b90129d25b",
  "js/ui/account.js": "7b0c23102cdc9d1ff19207dd2432b1f44f4e3716d1f2eee495e4f37073c4b183",
  "js/ui/board.js": "a535ee3a33e17cb0431b5c700b9f0e7715661f1b9feb780b1ec3321d4611b468",
  "js/ui/book.js": "7081507f49290d9361c5a372343f4a3eda7d96a4cfbf89fc79f0762a68bc9a3d",
  "js/ui/classics.js": "0a8e56a36c72af927e42225e9a7b1c2e85a9f02183c9bda89948a4b1eba522a9",
  "js/ui/coach.js": "0bade14be9920ec1ddafcc2d433beb0aecd5429bc9361e68aed13e8cd84f0c36",
  "js/ui/feedback.js": "d3ce025af5ba263cbefa79ab776522271465b78ce712e0bca88a38338eceb238",
  "js/ui/home.js": "349715884ac2e2f8d0510597c36a6d7b025c51a5af6fb650dc3784da74c1cbd4",
  "js/ui/kit.js": "19cc0d8f5ef0fe640547f525c4ddbfb77b50babdaf226575f4467f85b154da14",
  "js/ui/museum.js": "d96b4d760934792212720a3433b3052efe526eba3052546e24da4a3722597066",
  "js/ui/notebook.js": "9a45109b2e20b940125b211562099bb90125d71cef2c78004ab4617ef56a6790",
  "js/ui/openings.js": "5ea88e98f78f878757b0c149c229ff5ffecdeff6855c2d8c17337ade59460537",
  "js/ui/practice-board.js": "0a9199bd79ee28c0b13c884454d5a4f9f80e0c306419759c83f04cbfd35cd11d",
  "js/ui/progress.js": "f9f15db67d20521a418ae08b1ccad776cd0406f0c198883d29846ce53b7d44a6",
  "js/ui/settings.js": "505458f1e2141a4075a4422136037f5a0f1aebe4d26ebeb3bd7d9751afb6e61c",
  "js/ui/shell.js": "90a7b165fb1d1191b7da40491d20fd8192c8f78cf763d71600a3d39f6dab13ae",
  "js/ui/theory.js": "52415b975199af4daa0d49f89604a5f7bc6bc9587b21e450ed7ac2186fbee59c",
  "manifest.json": "7102c866baa63f386b20a9bcb1d81363fa0144fbc9b8d7b749e0f4bceddb454e",
  "styles.css": "79150ae43f1cca6daa123001e6bc856ed23d6d87735f7db8d17b1bfa31a36961",
};

const VERSION = CACHE_NAME.slice(STATIC_PREFIX.length);
const SCOPE_URL = new URL("./", self.location.href);
const RUNTIME_MAX_ENTRIES = 40; // files cached on demand next to the precache (translations apart: a handful, needed offline)
const LANGUAGE_PATH = "js/lang/";
const RUNTIME_PATHS = ["assets/", "js/data/", LANGUAGE_PATH];
const LANGUAGES_TIMEOUT_MS = 20000; // for the translations a new build brings along
const UPDATE_CHECK_MS = 15 * 60 * 1000;
const NAVIGATION_TIMEOUT_MS = 8000; // only when the precached shell is missing

const CORE_SET = new Set(CORE_ASSETS.map((asset) => {
  const url = new URL(asset, SCOPE_URL);
  return url.pathname + url.search;
}));

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// ---------- Small helpers ----------

// The path of a request inside this worker's scope ("" for the root, "js/app.js"),
// or null when it is another origin or outside the scope.
function scopedPath(url) {
  if (url.origin !== SCOPE_URL.origin || !url.pathname.startsWith(SCOPE_URL.pathname)) return null;
  return url.pathname.slice(SCOPE_URL.pathname.length);
}

// A failure that would otherwise be silent (quota, a refused engine file): logged
// here and sent to the open pages, which log it too.
function report(kind, detail) {
  const text = detail && detail.message ? detail.message : String(detail || "");
  try {
    console.warn("[Ludus SW]", kind, text);
  } catch (error) {
    // No console, nothing to do.
  }
  return self.clients.matchAll({ type: "window" })
    .then((list) => list.forEach((client) => client.postMessage({ type: "ludus-sw", event: kind, detail: text })))
    .catch(() => {});
}

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function defaultType(url) {
  return /\.wasm$/i.test(url) ? "application/wasm" : "text/javascript";
}

// A fresh Response around verified bytes (the engine's or any file's): only the content type is kept (the body
// is already decoded, so a copied Content-Encoding would be wrong).
function verifiedResponse(buffer, type, url) {
  return new Response(buffer, { status: 200, headers: { "content-type": type || defaultType(url) } });
}

// ---------- Install: precache, all or nothing ----------

// What the older builds keep on this device: path -> the cached files with it. Used only through their SHA-256.
async function olderFiles() {
  const found = new Map();
  for (const name of (await caches.keys()).filter((key) => key.startsWith(STATIC_PREFIX) && key !== CACHE_NAME)) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const path = scopedPath(new URL(request.url));
      if (path === null) continue;
      if (!found.has(path)) found.set(path, []);
      found.get(path).push(() => cache.match(request));
    }
  }
  return found;
}

// A file of this build, checked against FILE_HASHES: from an older build when it did not change (most deploys touch a few files), else
// from the HTTP cache (the page has usually just downloaded it), else from the network. Null when none is the right one.
async function verifiedFile(url, path, older, signal) {
  const expected = FILE_HASHES[path];
  for (const open of older.get(path) || []) {
    const hit = await open();
    if (!hit) continue;
    const buffer = await hit.arrayBuffer();
    if (await sha256Hex(buffer) === expected) return verifiedResponse(buffer, hit.headers.get("content-type"), url);
  }
  return (await fetchVerified(url, expected, false, signal)) || fetchVerified(url, expected, true, signal);
}

// Every file must be the one this build was made of: the bytes are checked (verifiedFile), and the page, which names the
// build itself, is fetched past the HTTP cache (GitHub Pages sends max-age=600, which would hand back the previous
// deploy's for ten minutes).
async function precache() {
  const cache = await caches.open(CACHE_NAME);
  const older = await olderFiles();
  await Promise.all(CORE_ASSETS.map(async (asset) => {
    const url = new URL(asset, SCOPE_URL);
    const path = scopedPath(url);
    if (hasOwn(FILE_HASHES, path)) {
      const file = await verifiedFile(url.href, path, older);
      if (!file) throw new Error(`precache: ${asset} is not the file of this build`);
      await cache.put(url.href, file);
      return;
    }
    const request = new Request(url.href, { cache: "reload", credentials: "same-origin" });
    const response = await fetch(request);
    if (!response.ok) throw new Error(`precache: ${response.status} for ${asset}`);
    await cache.put(request.url, response);
  }));
  const shell = await cache.match(new URL("./index.html", SCOPE_URL).href);
  const html = shell ? await shell.text() : "";
  const found = (html.match(/<meta\s+name="ludus-version"\s+content="([^"]*)"/i) || [])[1];
  if (found !== VERSION) {
    // A deploy is half way: the next update check tries again (the old worker keeps running).
    throw new Error(`precache: index.html is build ${found || "?"}, this worker is ${VERSION}`);
  }
}

// The translations the previous builds kept on this device, in this build's version, so that whoever reads one does not lose
// it offline with an update. Best effort: without it the page asks for the file when it needs it.
async function carryLanguages() {
  const older = await olderFiles();
  const paths = Array.from(older.keys()).filter((path) => path.startsWith(LANGUAGE_PATH));
  const cache = await caches.open(CACHE_NAME);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LANGUAGES_TIMEOUT_MS);
  await Promise.all(paths.map(async (path) => {
    try {
      const url = new URL(`${path}?v=${VERSION}`, SCOPE_URL);
      if (hasOwn(FILE_HASHES, path)) {
        const file = await verifiedFile(url.href, path, older, controller.signal);
        if (file) await cache.put(url.href, file);
        return;
      }
      const response = await fetch(new Request(url.href, { cache: "reload", credentials: "same-origin" }), { signal: controller.signal });
      if (storable(url, path, response)) await cache.put(url.href, response);
    } catch (error) {
      // Offline again, or a language that is no longer there.
    }
  }));
  clearTimeout(timer);
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => carryLanguages().catch(() => {})));
});

// ---------- Activate: migrate the engine, drop only our own old caches ----------

// An engine downloaded by an older worker lives in its (about to be deleted)
// static cache: keep it, if it is byte-for-byte the one this build expects.
async function migrateEngine() {
  const target = await caches.open(ENGINE_CACHE);
  const older = (await caches.keys()).filter((key) => key.startsWith(STATIC_PREFIX) && key !== CACHE_NAME);
  for (const rel of Object.keys(ENGINE_FILES)) {
    const url = new URL(rel, SCOPE_URL).href;
    if (await target.match(url)) continue;
    for (const key of older) {
      const hit = await (await caches.open(key)).match(url);
      if (!hit) continue;
      const buffer = await hit.arrayBuffer();
      if (await sha256Hex(buffer) !== ENGINE_FILES[rel]) continue;
      await target.put(url, verifiedResponse(buffer, hit.headers.get("content-type"), url));
      break;
    }
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      await migrateEngine();
    } catch (error) {
      report("engine-migration-failed", error);
    }
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => (key.startsWith(STATIC_PREFIX) && key !== CACHE_NAME) || (key.startsWith(ENGINE_PREFIX) && key !== ENGINE_CACHE))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// The page asks for the swap only when the person agrees to reload.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && typeof data === "object" && data.type === "SKIP_WAITING") self.skipWaiting();
});

// ---------- Navigations ----------

let lastUpdateCheck = 0;

function checkForUpdate() {
  const now = Date.now();
  if (now - lastUpdateCheck < UPDATE_CHECK_MS) return Promise.resolve();
  lastUpdateCheck = now;
  return self.registration.update().catch(() => {});
}

async function shellResponse(request) {
  const cache = await caches.open(CACHE_NAME);
  const shell = await cache.match(new URL("./index.html", SCOPE_URL).href);
  if (shell) return shell;
  // The browser evicted the precache (storage pressure): the network, but never forever.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);
  try {
    return await fetch(request.url, { signal: controller.signal, credentials: "same-origin", cache: "no-cache" });
  } finally {
    clearTimeout(timer);
  }
}

// ---------- The engine ----------

// One network fetch whose bytes must match the expected SHA-256; null when they do not.
async function fetchVerified(url, expected, bypassHttpCache, signal) {
  const response = await fetch(new Request(url, { cache: bypassHttpCache ? "reload" : "default", credentials: "same-origin" }), { signal });
  if (response.status !== 200) return null;
  const buffer = await response.arrayBuffer();
  if (await sha256Hex(buffer) !== expected) return null;
  return verifiedResponse(buffer, response.headers.get("content-type"), url);
}

async function engineResponse(event, rel) {
  const cache = await caches.open(ENGINE_CACHE);
  const url = new URL(rel, SCOPE_URL).href;
  const hit = await cache.match(url);
  if (hit) return hit;
  const expected = ENGINE_FILES[rel];
  let verified = await fetchVerified(url, expected, false);
  if (!verified) verified = await fetchVerified(url, expected, true); // once more, past a stale HTTP-cache copy
  if (!verified) {
    event.waitUntil(report("engine-refused", `${rel} does not match the build of this service worker`));
    return Response.error();
  }
  event.waitUntil(cache.put(url, verified.clone()).catch((error) => report("engine-cache-failed", error)));
  return verified;
}

// ---------- Everything else ----------

const versionOf = (url) => url.searchParams.get("v");

// May this response be kept? Only a complete same-origin 200 of a file that is ours,
// with no query string but the build version, and never another build's.
function storable(url, path, response) {
  if (response.status !== 200 || response.type !== "basic") return false;
  if (!(CORE_SET.has(url.pathname + url.search) || RUNTIME_PATHS.some((prefix) => path.startsWith(prefix)))) return false;
  for (const key of url.searchParams.keys()) {
    if (key !== "v") return false;
  }
  const version = versionOf(url);
  return version === null || version === VERSION;
}

async function trim(cache) {
  const extra = (await cache.keys()).filter((key) => {
    const url = new URL(key.url);
    return !CORE_SET.has(url.pathname + url.search) && !scopedPath(url).startsWith(LANGUAGE_PATH);
  });
  for (let i = 0; i < extra.length - RUNTIME_MAX_ENTRIES; i += 1) await cache.delete(extra[i]);
}

async function remember(cache, request, response) {
  try {
    await cache.put(request, response);
    await trim(cache);
  } catch (error) {
    report("cache-put-failed", error); // quota: the page still got its response
  }
}

async function staticResponse(event, request, url, path) {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(request);
  if (hit) return hit;
  // A lazily loaded script of ANOTHER build (an old tab, after an update): refuse it
  // rather than mix versions; the page reports that loading failed and offers a reload.
  const version = versionOf(url);
  if ((path.startsWith("js/data/") || path.startsWith(LANGUAGE_PATH)) && version !== null && version !== VERSION) return Response.error();
  const response = await fetch(request);
  if (storable(url, path, response)) event.waitUntil(remember(cache, request, response.clone()));
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  const path = scopedPath(url);
  if (path === null) return; // not ours: another origin, or outside the scope

  if (request.mode === "navigate") {
    if (path === "" || path === "index.html") {
      event.waitUntil(checkForUpdate());
      event.respondWith(shellResponse(request));
    }
    return; // a link to LICENSE, a markdown file, ...: the browser's own business
  }
  if (hasOwn(ENGINE_FILES, path)) {
    event.respondWith(engineResponse(event, path));
    return;
  }
  if (request.headers.has("range")) return;
  if (!CORE_SET.has(url.pathname + url.search) && !RUNTIME_PATHS.some((prefix) => path.startsWith(prefix))) return;
  event.respondWith(staticResponse(event, request, url, path));
});
