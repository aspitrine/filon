// ── PWA : mode hors ligne, installation et persistance des sauvegardes ──────
function initPwa() {
  // Demande au navigateur (notamment Safari iPadOS) de ne pas effacer les sauvegardes.
  navigator.storage?.persist?.().catch(() => {});

  const installBtn = $("pwaInstall");
  const updateBtn = $("pwaUpdate");
  let deferredInstall = null;

  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstall = e;
    if (installBtn) installBtn.hidden = false;
  });
  addEventListener("appinstalled", () => {
    deferredInstall = null;
    if (installBtn) installBtn.hidden = true;
    toast("Filon est installé pour jouer hors ligne");
  });
  if (installBtn) {
    installBtn.onclick = async () => {
      if (!deferredInstall) return;
      deferredInstall.prompt();
      await deferredInstall.userChoice.catch(() => {});
      deferredInstall = null;
      installBtn.hidden = true;
    };
  }

  // Le Service Worker n'est actif qu'en HTTPS (ou localhost) et en version PWA.
  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol) || typeof WASM_BASE64 === "string") return;

  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    refreshing = true;
    location.reload();
  });

  navigator.serviceWorker.register("./sw.js").then((reg) => {
    const showUpdate = (worker) => {
      if (!updateBtn || !worker) return;
      updateBtn.hidden = false;
      updateBtn.onclick = () => worker.postMessage("SKIP_WAITING");
    };
    if (reg.waiting) showUpdate(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) showUpdate(worker);
      });
    });
  }).catch(() => {});
}
