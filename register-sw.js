if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(function (e) {
    console.warn("service worker registration failed", e);
  });
}
