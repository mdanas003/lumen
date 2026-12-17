// Focus sessions: mood check-in, gentle breathing when stressed, Pomodoro timer, Study Hub of learning tools,
// and the block list that the Lumen Focus Shield browser extension enforces during a session.
import * as progress from "./progress.js";

const KEY = "lumen.focus";
const HUB_KEY = "lumen.hub";

export const DEFAULT_TOOLS = [
  { name: "Khan Academy", url: "https://www.khanacademy.org", tag: "Maths, science, more" },
  { name: "Wikipedia", url: "https://www.wikipedia.org", tag: "Encyclopedia" },
  { name: "Desmos", url: "https://www.desmos.com/calculator", tag: "Graphing calculator" },
  { name: "GeoGebra", url: "https://www.geogebra.org", tag: "Geometry and graphs" },
  { name: "PhET Simulations", url: "https://phet.colorado.edu", tag: "Science simulations" },
  { name: "Duolingo", url: "https://www.duolingo.com", tag: "Languages" },
  { name: "Wolfram Alpha", url: "https://www.wolframalpha.com", tag: "Step-by-step answers" },
  { name: "BBC Bitesize", url: "https://www.bbc.co.uk/bitesize", tag: "Revision guides" },
  { name: "CK-12", url: "https://www.ck12.org", tag: "Free textbooks" },
  { name: "Project Gutenberg", url: "https://www.gutenberg.org", tag: "Free books" },
  { name: "Merriam-Webster", url: "https://www.merriam-webster.com", tag: "Dictionary" },
  { name: "Typing Club", url: "https://www.typingclub.com", tag: "Learn to type" },
];
export const DEFAULT_BLOCKED = ["youtube.com", "instagram.com", "tiktok.com", "facebook.com", "x.com", "twitter.com", "reddit.com", "netflix.com", "twitch.tv", "discord.com", "snapchat.com", "roblox.com", "primevideo.com", "9gag.com"];

export function domainOf(url) {
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch { return ""; }
}

export function loadHub() {
  try {
    const h = JSON.parse(localStorage.getItem(HUB_KEY));
    if (h?.tools && h?.blocked) return h;
  } catch { /* fall through to defaults */ }
  return { tools: DEFAULT_TOOLS, blocked: DEFAULT_BLOCKED, strict: false };
}
function saveHub(h) { localStorage.setItem(HUB_KEY, JSON.stringify(h)); }

const MOODS = [
  { id: "great", emoji: "😄", label: "Great" },
  { id: "good", emoji: "🙂", label: "Good" },
  { id: "okay", emoji: "😐", label: "Okay" },
  { id: "stressed", emoji: "😟", label: "Stressed" },
  { id: "overwhelmed", emoji: "😫", label: "Overwhelmed" },
];
const BREAK_TIPS = [
  "Stand up and stretch your arms above your head.",
  "Look at something far away for 20 seconds to rest your eyes.",
  "Have a glass of water.",
  "Take 5 slow breaths: in for 4, out for 6.",
  "Walk around the room and roll your shoulders.",
];

export function initFocus(ctx) {
  const { $, $$, esc, toast } = ctx;
  const btn = $("#focusBtn");
  const dlg = $("#focusDialog");
  const body = $("#focusBody");
  let hub = loadHub();
  let shield = { connected: false, version: null };
  let s = load();
  let tickTimer = null;

  /* ----- Shield bridge (extension content script relays these messages) ----- */
  addEventListener("message", (e) => {
    if (e.source !== window || e.data?.source !== "lumen-shield") return;
    if (e.data.type === "hello" || e.data.type === "status") {
      const was = shield.connected;
      shield = { connected: true, version: e.data.version, active: e.data.active };
      if (!was) { paintShield(); if (s.mode === "focus" && s.endsAt > Date.now()) tellShield(); }
    }
  });
  const post = (msg) => window.postMessage({ source: "lumen-app", ...msg }, location.origin);
  post({ type: "ping" });
  function tellShield() {
    if (s.mode === "focus" && s.endsAt > Date.now()) {
      post({ type: "focus-start", endsAt: s.endsAt, blocked: hub.blocked, allowed: hub.tools.map((t) => domainOf(t.url)), strict: hub.strict, home: location.origin });
    } else post({ type: "focus-stop" });
  }

  /* ----- State ----- */
  function load() {
    try { return { mode: "idle", ...(JSON.parse(localStorage.getItem(KEY)) ?? {}) }; } catch { return { mode: "idle" }; }
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(s)); }
  const left = () => Math.max(0, Math.round(((s.paused ? s.pausedLeft : s.endsAt - Date.now())) / 1000));
  const fmt = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  function paint() {
    const running = s.mode === "focus" || s.mode === "break";
    btn.classList.toggle("running", s.mode === "focus" && !s.paused);
    btn.classList.toggle("break", s.mode === "break");
    btn.classList.toggle("paused", Boolean(s.paused));
    $("#focusTime").textContent = running ? `${s.mode === "break" ? "Break" : s.paused ? "Paused" : "Focus"} ${fmt(left())}` : "Focus";
    btn.setAttribute("aria-label", running ? `${s.mode} session, ${fmt(left())} left. Open focus controls` : "Start a focus session");
    document.title = running && !s.paused ? `${fmt(left())} · Lumen` : "Lumen: read, hear and remember anything";
    if (dlg.open && body.dataset.view === "running") paintRunning();
  }

  function tick() {
    if (s.paused || (s.mode !== "focus" && s.mode !== "break")) return paint();
    if (Date.now() >= s.endsAt) {
      chime();
      if (s.mode === "focus") {
        progress.log("focusMin", s.minutes);
        const tip = BREAK_TIPS[Math.floor(Math.random() * BREAK_TIPS.length)];
        s = { ...s, mode: "break", endsAt: Date.now() + s.breakMin * 60_000 };
        save();
        tellShield();
        ctx.speaker.stop();
        toast(`Great focus! ${s.minutes} minutes done. Take a ${s.breakMin}-minute break: ${tip}`, 10000);
        notify("Time for a break", tip);
        ctx.confetti();
      } else {
        s = { mode: "idle" };
        save();
        toast("Break's over. Start another focus session when you're ready.", 6000);
        notify("Break's over", "Ready for another focus session?");
      }
    }
    paint();
  }

  function startTimer() {
    clearInterval(tickTimer);
    tickTimer = setInterval(tick, 1000);
    paint();
  }

  /* ----- Dialog views ----- */
  btn.addEventListener("click", () => {
    if (s.mode === "focus" || s.mode === "break") showRunning();
    else showCheckin();
    dlg.showModal();
  });
  $("#hubBtn").addEventListener("click", () => { showHub(); dlg.showModal(); });
  $("#focusClose").addEventListener("click", () => dlg.close());

  function showCheckin() {
    body.dataset.view = "checkin";
    $("#focusTitle").textContent = "Start a focus session";
    body.innerHTML = `
      <p class="q">How are you feeling right now?</p>
      <div class="moods" role="radiogroup" aria-label="Mood">
        ${MOODS.map((m) => `<button role="radio" aria-checked="false" data-mood="${m.id}"><span aria-hidden="true">${m.emoji}</span>${m.label}</button>`).join("")}
      </div>
      <div id="moodNext"></div>`;
    $$("[data-mood]", body).forEach((b) => b.addEventListener("click", () => {
      $$("[data-mood]", body).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      progress.logMood(b.dataset.mood);
      showPlan(b.dataset.mood);
    }));
  }

  function showPlan(mood) {
    const gentle = mood === "stressed" || mood === "overwhelmed";
    const min = gentle ? 15 : s.lastMinutes ?? 25;
    $("#moodNext").innerHTML = `
      ${gentle ? `<div class="gentle"><b>Let's go gently.</b> A shorter session works better when you're stressed. One minute of slow breathing first can calm your body down.
        <button class="btn small" id="breatheBtn">Breathe with me (1 min)</button></div>` : mood === "great" ? `<p class="muted">Brilliant. Let's use that energy.</p>` : ""}
      <div class="row">
        <div><p class="lbl">Focus for</p><div class="chips" data-group="min">${[15, 25, 45, 60].map((m) => `<button class="chip ${m === min ? "on" : ""}" data-v="${m}">${m} min</button>`).join("")}</div></div>
        <div><p class="lbl">Then a break of</p><div class="chips" data-group="brk">${[5, 10].map((m) => `<button class="chip ${m === (min >= 45 ? 10 : 5) ? "on" : ""}" data-v="${m}">${m} min</button>`).join("")}</div></div>
      </div>
      <div class="shield-box" id="shieldBox"></div>
      <button class="btn primary wide" id="startFocus">Start focusing</button>
      <button class="link-btn" id="openHub">Open the Study Hub</button>`;
    $$(".chips", body).forEach((g) => g.addEventListener("click", (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      $$(".chip", g).forEach((x) => x.classList.toggle("on", x === c));
    }));
    $("#breatheBtn")?.addEventListener("click", () => breathe(() => showCheckinAfterBreath(mood)));
    $("#openHub").addEventListener("click", showHub);
    $("#startFocus").addEventListener("click", () => {
      const minutes = Number($('[data-group="min"] .on', body).dataset.v);
      const breakMin = Number($('[data-group="brk"] .on', body).dataset.v);
      start(minutes, breakMin, mood);
    });
    paintShield();
  }

  function showCheckinAfterBreath(mood) {
    showCheckin();
    $(`[data-mood="${mood}"]`, body)?.setAttribute("aria-checked", "true");
    showPlan(mood);
    toast("Nice breathing. When you're ready, start a short session.");
  }

  function breathe(done) {
    body.dataset.view = "breathe";
    $("#focusTitle").textContent = "Breathe with me";
    body.innerHTML = `<div class="breathe"><div class="orb" id="orb"><span id="orbText">Get ready</span></div><p class="muted" id="orbCount"></p><button class="btn small" id="skipBreath">Skip</button></div>`;
    const steps = [["Breathe in", "in"], ["Hold", "hold"], ["Breathe out", "out"], ["Hold", "hold2"]];
    let i = 0;
    const total = 16; // 4 rounds of box breathing, 4 seconds each step
    const orb = $("#orb");
    let timer;
    const step = () => {
      if (i >= total) { clearInterval(timer); return done(); }
      const [label, cls] = steps[i % 4];
      orb.className = `orb ${cls}`;
      $("#orbText").textContent = label;
      $("#orbCount").textContent = `Round ${Math.floor(i / 4) + 1} of 4`;
      if (i % 4 === 0 || i % 4 === 2) ctx.speaker.say(label, { rate: 0.8 });
      i++;
    };
    step();
    timer = setInterval(step, 4000);
    $("#skipBreath").addEventListener("click", () => { clearInterval(timer); done(); });
    dlg.addEventListener("close", () => clearInterval(timer), { once: true });
  }

  function start(minutes, breakMin, mood) {
    s = { mode: "focus", minutes, breakMin, mood, endsAt: Date.now() + minutes * 60_000, lastMinutes: minutes, startedAt: Date.now() };
    save();
    tellShield();
    startTimer();
    dlg.close();
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    toast(shield.connected
      ? `Focus on for ${minutes} minutes. Focus Shield is blocking distractions.`
      : `Focus on for ${minutes} minutes. Lumen will tell you when to take a break.`);
  }

  function showRunning() {
    body.dataset.view = "running";
    $("#focusTitle").textContent = s.mode === "break" ? "Break time" : "Focusing";
    body.innerHTML = `
      <div class="big-timer" id="bigTimer"></div>
      <p class="muted center" id="runInfo"></p>
      <div class="shield-box" id="shieldBox"></div>
      <div class="modal-actions">
        <button class="btn" id="pauseFocus"></button>
        <button class="btn" id="endFocus">End session</button>
        <button class="btn primary" id="hubFromRun">Study Hub</button>
      </div>`;
    $("#pauseFocus").addEventListener("click", () => {
      if (s.paused) { s.endsAt = Date.now() + s.pausedLeft; s.paused = false; delete s.pausedLeft; }
      else { s.pausedLeft = s.endsAt - Date.now(); s.paused = true; }
      save();
      if (s.mode === "focus") s.paused ? post({ type: "focus-stop" }) : tellShield();
      paint();
    });
    $("#endFocus").addEventListener("click", () => endEarly());
    $("#hubFromRun").addEventListener("click", showHub);
    paintRunning();
    paintShield();
  }

  function paintRunning() {
    const t = $("#bigTimer");
    if (!t) return;
    t.textContent = fmt(left());
    $("#runInfo").textContent = s.mode === "break" ? "Rest your eyes, move around, drink some water." : s.paused ? "Paused. Distractions are unblocked while paused." : `${s.minutes}-minute session, then a ${s.breakMin}-minute break.`;
    $("#pauseFocus").textContent = s.paused ? "Resume" : "Pause";
  }

  function endEarly() {
    if (s.mode === "focus") {
      const done = Math.floor((Date.now() - (s.startedAt ?? Date.now())) / 60_000);
      if (done > 0) progress.log("focusMin", done);
    }
    s = { mode: "idle", lastMinutes: s.lastMinutes };
    save();
    tellShield();
    paint();
    dlg.close();
    toast("Session ended. Every bit of focus counts.");
  }

  function paintShield() {
    const box = $("#shieldBox");
    if (!box) return;
    box.innerHTML = shield.connected
      ? `<span class="dot on"></span><div><b>Focus Shield is on</b><br><span class="muted">${hub.strict ? "Strict mode: only your study tools and Lumen are allowed." : `${hub.blocked.length} distracting sites will be blocked during focus.`}</span></div>`
      : `<span class="dot"></span><div><b>Block distracting sites?</b><br><span class="muted">Add the free Lumen Focus Shield to Chrome or Edge to block sites like YouTube and Instagram while you focus.</span> <a href="shield.html" target="_blank" rel="noopener">How to add it</a></div>`;
  }

  /* ----- Study Hub ----- */
  function showHub() {
    body.dataset.view = "hub";
    $("#focusTitle").textContent = "Study Hub";
    const tile = (t, i) => {
      const d = domainOf(t.url);
      return `<li><a class="tool" href="${esc(t.url)}" target="_blank" rel="noopener"><span class="av" style="--h:${(d.length * 47) % 360}">${esc(t.name[0] ?? "?")}</span><span><b>${esc(t.name)}</b><small>${esc(t.tag || d)}</small></span></a><button class="icon-btn rm" data-rm-tool="${i}" aria-label="Remove ${esc(t.name)}">×</button></li>`;
    };
    body.innerHTML = `
      <p class="muted">Everything you need to study, in one place. These stay open during focus sessions.</p>
      <ul class="tools-grid">${hub.tools.map(tile).join("")}</ul>
      <form class="add-row" id="addTool"><input name="name" placeholder="Name, e.g. My class site" required maxlength="40"><input name="url" placeholder="Web address" required maxlength="200"><button class="btn small">Add</button></form>
      <h4>Blocked during focus</h4>
      <div class="chips blocked">${hub.blocked.map((b, i) => `<span class="chip on">${esc(b)} <button data-rm-block="${i}" aria-label="Unblock ${esc(b)}">×</button></span>`).join("")}</div>
      <form class="add-row" id="addBlock"><input name="site" placeholder="Add a site to block, e.g. spotify.com" required maxlength="100"><button class="btn small">Block</button></form>
      <label class="toggle"><input type="checkbox" id="strictMode" ${hub.strict ? "checked" : ""}><span></span>Strict mode <small>(block every site except Lumen and your study tools)</small></label>
      <div class="shield-box" id="shieldBox"></div>
      <div class="modal-actions"><button class="btn" id="hubReset">Reset to defaults</button>${s.mode === "idle" ? `<button class="btn primary" id="hubStart">Start a focus session</button>` : ""}</div>`;
    const changed = () => { saveHub(hub); tellShield(); showHub(); };
    $$("[data-rm-tool]", body).forEach((b) => b.addEventListener("click", () => { hub.tools.splice(Number(b.dataset.rmTool), 1); changed(); }));
    $$("[data-rm-block]", body).forEach((b) => b.addEventListener("click", () => { hub.blocked.splice(Number(b.dataset.rmBlock), 1); changed(); }));
    $("#addTool").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const url = String(f.get("url")).trim();
      if (!domainOf(url)) return toast("That web address doesn't look right.");
      hub.tools.push({ name: String(f.get("name")).trim(), url: /^https?:/i.test(url) ? url : `https://${url}`, tag: domainOf(url) });
      changed();
    });
    $("#addBlock").addEventListener("submit", (e) => {
      e.preventDefault();
      const d = domainOf(new FormData(e.target).get("site"));
      if (!d) return toast("That web address doesn't look right.");
      if (!hub.blocked.includes(d)) hub.blocked.push(d);
      changed();
    });
    $("#strictMode").addEventListener("change", (e) => { hub.strict = e.target.checked; saveHub(hub); tellShield(); paintShield(); });
    $("#hubReset").addEventListener("click", () => { hub = { tools: [...DEFAULT_TOOLS], blocked: [...DEFAULT_BLOCKED], strict: false }; changed(); });
    $("#hubStart")?.addEventListener("click", showCheckin);
    paintShield();
  }

  /* ----- Helpers ----- */
  function notify(title, text) {
    try { if (document.hidden && Notification.permission === "granted") new Notification(title, { body: text, icon: "icon.svg" }); } catch { /* optional */ }
  }
  function chime() {
    try {
      const ac = new AudioContext();
      [660, 880].forEach((f, k) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.frequency.value = f;
        const t0 = ac.currentTime + k * 0.25;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
        o.connect(g).connect(ac.destination);
        o.start(t0);
        o.stop(t0 + 0.7);
      });
    } catch { /* sound is optional */ }
  }

  if (s.mode === "focus" || s.mode === "break") startTimer();
  else paint();
  return { state: () => s, shield: () => shield, hub: () => hub, showHub, open: () => btn.click() };
}
