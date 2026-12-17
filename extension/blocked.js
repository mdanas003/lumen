const QUOTES = [
  "Small steps every day add up to big results.",
  "You don't have to be perfect. You just have to keep going.",
  "Future you will be glad you stayed.",
  "One page at a time.",
  "Focus is a muscle. You're training it right now.",
];
const params = new URLSearchParams(location.search);
const site = params.get("site");
document.getElementById("why").textContent = site
  ? `${site} is paused while you focus.`
  : "Strict mode is on: only Lumen and your study tools are open right now.";
document.getElementById("quote").textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];

chrome.storage.local.get("session", ({ session }) => {
  const home = document.getElementById("home");
  if (session?.home) home.href = session.home;
  else home.hidden = true;
  const tools = (session?.allowed ?? []).filter(Boolean);
  if (tools.length) {
    document.getElementById("toolsBox").hidden = false;
    const ul = document.getElementById("tools");
    for (const d of tools) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `https://${d}`;
      a.textContent = d;
      li.append(a);
      ul.append(li);
    }
  }
  const tick = () => {
    const left = Math.max(0, Math.round(((session?.endsAt ?? 0) - Date.now()) / 1000));
    document.getElementById("left").textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
    if (left === 0) {
      document.querySelector("h1").textContent = "Session complete. Nice work!";
      document.getElementById("why").textContent = site ? `You can open ${site} again.` : "The web is open again.";
      if (site) {
        const back = document.createElement("a");
        back.className = "btn";
        back.href = `https://${site}`;
        back.textContent = `Go to ${site}`;
        document.querySelector(".actions").append(back);
      }
      clearInterval(timer);
    }
  };
  const timer = setInterval(tick, 1000);
  tick();
});
