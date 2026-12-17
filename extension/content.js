// Bridge between the Lumen web app and the extension. Runs only on Lumen's own pages.
const VERSION = chrome.runtime.getManifest().version;

function tellPage(msg) {
  window.postMessage({ source: "lumen-shield", version: VERSION, ...msg }, location.origin);
}

window.addEventListener("message", (e) => {
  if (e.source !== window || e.data?.source !== "lumen-app") return;
  const { type } = e.data;
  if (!["ping", "focus-start", "focus-stop"].includes(type)) return;
  chrome.runtime.sendMessage(e.data, (status) => {
    if (chrome.runtime.lastError) return;
    tellPage({ type: "status", ...(status ?? {}) });
  });
});

tellPage({ type: "hello" });
