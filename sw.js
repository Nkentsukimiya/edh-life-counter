// EDHライフカウンター offline support.
//
// Bump CACHE_VERSION on every release (keep it in step with
// APP_VERSION in index.html) so installed copies pick up the new
// version instead of serving the old cache forever.
//
// Strategy: stale-while-revalidate for same-origin GETs — the
// cached app opens instantly and offline, and a fresh copy is
// fetched in the background whenever the network is there.
// Cross-origin requests (the Scryfall sticker sheet images) are
// never cached: offline, the app shows a note in their place.
var CACHE_VERSION = "2027.01.01";
var CACHE_NAME = "edh-life-counter-" + CACHE_VERSION;
var APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        if (name !== CACHE_NAME) return caches.delete(name);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // sticker images etc.

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(request, { ignoreSearch: true }).then(function (cached) {
        var network = fetch(request).then(function (response) {
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        }).catch(function () {
          // Offline: fall back to the cached app shell for
          // navigations, the cached copy for everything else.
          if (cached) return cached;
          if (request.mode === "navigate") {
            return cache.match("./index.html");
          }
          throw new Error("offline and not cached: " + request.url);
        });
        return cached || network;
      });
    })
  );
});
