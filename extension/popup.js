const box = document.getElementById("state");
const fmt = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function render(st) {
  if (!st?.active) {
    box.innerHTML = `<p>The shield is off.</p><p class="muted">Start a focus session in Lumen and distracting sites will be blocked until it ends.</p>`;
    return;
  }
  if (st.paused) {
    box.innerHTML = `<div class="timer small">${fmt(st.pausedUntil - Date.now())}</div><p class="muted">Shield paused. It turns back on automatically.</p><button class="btn primary" id="resume">Turn it back on now</button>`;
    document.getElementById("resume").onclick = () => chrome.runtime.sendMessage({ type: "resume" }, render);
    return;
  }
  box.innerHTML = `<div class="timer small">${fmt(st.endsAt - Date.now())}</div>
    <p class="muted">left in your focus session. ${st.strict ? "Strict mode: only study tools are open." : `${st.blocked} sites blocked.`}</p>
    <button class="btn" id="pause">I really need a 5-minute pause</button>`;
  document.getElementById("pause").onclick = () => wait();
}

// A short pause takes 15 seconds of waiting: enough friction to break the habit loop, not a lock-out.
function wait() {
  let n = 15;
  box.innerHTML = `<p><b>Take a breath.</b> Is this important, or just a habit?</p><div class="timer small" id="n">${n}</div><button class="btn" id="cancel">Never mind, back to work</button>`;
  document.getElementById("cancel").onclick = () => { clearInterval(t); refresh(); };
  const t = setInterval(() => {
    n--;
    document.getElementById("n").textContent = n;
    if (n <= 0) {
      clearInterval(t);
      chrome.runtime.sendMessage({ type: "pause" }, render);
    }
  }, 1000);
}

function refresh() { chrome.runtime.sendMessage({ type: "ping" }, render); }
refresh();
setInterval(() => { if (!document.getElementById("n")) refresh(); }, 1000);
