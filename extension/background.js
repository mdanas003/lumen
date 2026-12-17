// Lumen Focus Shield: turns blocking rules on for the length of a Lumen focus session.
const RULE_BASE = 1000;

async function getSession() {
  const { session } = await chrome.storage.local.get("session");
  return session ?? null;
}

function hostOk(d) {
  return typeof d === "string" && /^[a-z0-9.-]+\.[a-z]{2,}$|^localhost$/.test(d) && d.length < 200;
}

async function clearRules() {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: existing.map((r) => r.id) });
}

async function applyRules(session) {
  await clearRules();
  // A stop may have arrived while we were waiting: only add rules for the session that is still current.
  const current = await getSession();
  if (!current || current.endsAt !== session.endsAt || current.endsAt <= Date.now()) return;
  const rules = [];
  let id = RULE_BASE;
  if (session.strict) {
    const allowed = [...new Set([...(session.allowed ?? []), session.homeHost, "localhost", "127.0.0.1"])].filter(hostOk);
    rules.push({
      id: id++, priority: 1,
      action: { type: "redirect", redirect: { extensionPath: "/blocked.html?strict=1" } },
      condition: { regexFilter: "^https?://", resourceTypes: ["main_frame"] },
    });
    if (allowed.length) {
      rules.push({ id: id++, priority: 2, action: { type: "allow" }, condition: { requestDomains: allowed, resourceTypes: ["main_frame"] } });
    }
  } else {
    for (const domain of (session.blocked ?? []).filter(hostOk).slice(0, 200)) {
      rules.push({
        id: id++, priority: 1,
        action: { type: "redirect", redirect: { extensionPath: `/blocked.html?site=${encodeURIComponent(domain)}` } },
        condition: { requestDomains: [domain], resourceTypes: ["main_frame", "sub_frame"] },
      });
    }
  }
  await chrome.declarativeNetRequest.updateDynamicRules({ addRules: rules });
  await chrome.action.setBadgeText({ text: "ON" });
  await chrome.action.setBadgeBackgroundColor({ color: "#2c6e6f" });
}

async function stop() {
  await clearRules();
  await chrome.storage.local.remove(["session", "pausedUntil"]);
  await chrome.alarms.clearAll();
  await chrome.action.setBadgeText({ text: "" });
}

async function start(msg, sender) {
  const endsAt = Number(msg.endsAt);
  if (!endsAt || endsAt <= Date.now()) return stop();
  let homeHost = "";
  try { homeHost = new URL(sender?.url ?? msg.home).hostname; } catch { /* no home */ }
  const session = {
    endsAt,
    blocked: Array.isArray(msg.blocked) ? msg.blocked.map(String) : [],
    allowed: Array.isArray(msg.allowed) ? msg.allowed.map(String) : [],
    strict: Boolean(msg.strict),
    home: sender?.origin ?? msg.home ?? "",
    homeHost,
  };
  await chrome.storage.local.set({ session });
  await chrome.storage.local.remove("pausedUntil");
  await applyRules(session);
  await chrome.alarms.clearAll();
  chrome.alarms.create("end", { when: endsAt });
}

async function status() {
  const session = await getSession();
  const { pausedUntil } = await chrome.storage.local.get("pausedUntil");
  const active = Boolean(session && session.endsAt > Date.now());
  return { active, endsAt: session?.endsAt ?? null, paused: Boolean(pausedUntil && pausedUntil > Date.now()), pausedUntil: pausedUntil ?? null, strict: session?.strict ?? false, blocked: session?.blocked?.length ?? 0 };
}

// Handle one message at a time so a start and a stop can never interleave.
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  serial(async () => {
    // Only Lumen pages (content script) and the extension's own pages may control the shield.
    const fromExtension = sender.id === chrome.runtime.id && !sender.tab;
    const fromLumen = sender.id === chrome.runtime.id && sender.tab;
    if (!fromExtension && !fromLumen) return reply({ error: "not allowed" });
    if (msg.type === "focus-start" && fromLumen) await start(msg, sender);
    else if (msg.type === "focus-stop") await stop();
    else if (msg.type === "pause" && fromExtension) {
      const session = await getSession();
      if (session) {
        const until = Math.min(Date.now() + 5 * 60_000, session.endsAt);
        await clearRules();
        await chrome.action.setBadgeText({ text: "II" });
        await chrome.storage.local.set({ pausedUntil: until });
        chrome.alarms.create("resume", { when: until });
      }
    } else if (msg.type === "resume" && fromExtension) {
      await resume();
    }
    reply(await status());
  }).catch(() => reply({ error: "failed" }));
  return true;
});

async function resume() {
  const session = await getSession();
  await chrome.storage.local.remove("pausedUntil");
  if (session && session.endsAt > Date.now()) await applyRules(session);
  else await stop();
}

chrome.alarms.onAlarm.addListener((alarm) => serial(async () => {
  if (alarm.name === "end") await stop();
  if (alarm.name === "resume") await resume();
}));

// Clean up a session that ended while the browser was closed.
chrome.runtime.onStartup.addListener(async () => {
  const session = await getSession();
  if (!session || session.endsAt <= Date.now()) await stop();
});
