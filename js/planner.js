// Homework planner: turns each assignment or test into small daily steps until the due date.
const KEY = "lumen.planner";
const DAY = 86_400_000;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
export const dayStr = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

const RECIPES = {
  homework: ["Understand the question", "Collect ideas", "Plan it", "Write it", "Review and finish"],
  essay: ["Understand the question", "Research and collect ideas", "Plan paragraphs", "Write the first half", "Write the second half", "Review, read aloud and finish"],
  reading: ["Read the first half (read-along or listen)", "Read the second half", "Make flashcards", "Review flashcards"],
  test: ["Make flashcards for every topic", "Review flashcards", "Quiz yourself", "Learn the weak topics again", "Review flashcards", "Final quiz"],
  project: ["Choose your topic and question", "Research", "Plan", "Make part 1", "Make part 2", "Check and finish"],
};

// Spread steps evenly over the days from today to the day before the due date (or the due day if it's today).
export function schedule(steps, due, today = new Date()) {
  const start = new Date(dayStr(today)).getTime();
  const end = due ? new Date(due).getTime() : start + (steps.length - 1) * DAY;
  const lastWorkDay = Math.max(start, end - DAY);
  const days = Math.max(1, Math.round((lastWorkDay - start) / DAY) + 1);
  return steps.map((text, i) => ({ id: Math.random().toString(36).slice(2, 9), text, day: dayStr(start + Math.floor((i * days) / steps.length) * DAY), done: false }));
}

export function initPlanner(ctx) {
  const { esc, toast } = ctx;
  const root = document.querySelector("#page-plan");
  let items = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(items));

  function add({ title, subject = "", due = "", type = "homework", hwId = null, assignmentId = null }) {
    if (hwId && items.some((x) => x.hwId === hwId)) return;
    if (assignmentId && items.some((x) => x.assignmentId === assignmentId)) return;
    items.push({ id: Math.random().toString(36).slice(2, 10), title, subject, due, type, hwId, assignmentId, created: Date.now(), steps: schedule(RECIPES[type] ?? RECIPES.homework, due) });
    save();
  }

  function draw() {
    items = load();
    const today = dayStr(new Date());
    const steps = items.flatMap((it) => it.steps.map((s) => ({ ...s, it })));
    const overdue = steps.filter((s) => !s.done && s.day < today);
    const todays = steps.filter((s) => !s.done && s.day === today);
    const upcoming = steps.filter((s) => !s.done && s.day > today).sort((a, b) => a.day.localeCompare(b.day)).slice(0, 12);
    const fmt = (d) => new Date(d + "T12:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
    const row = (s) => `<li class="step"><label><input type="checkbox" data-it="${s.it.id}" data-s="${s.id}"><span><b>${esc(s.text)}</b><small>${esc(s.it.title)}${s.it.due ? ` · due ${fmt(s.it.due)}` : ""}</small></span></label>
      <span class="step-actions"><button class="btn small" data-focus>⏱ Focus</button>${s.it.hwId ? `<button class="btn small" data-hw="${s.it.hwId}">Open</button>` : ""}</span></li>`;
    root.innerHTML = `<div class="page-inner">
      <header class="page-head"><h1>Homework planner</h1><p class="muted">Add homework or a test. Lumen splits it into small steps, one or two a day, so nothing piles up the night before.</p></header>
      <form class="hw-new" id="planForm"><div class="row3">
        <label>What is it?<input name="title" required placeholder="Science test on cells"></label>
        <label>Type<select name="type"><option value="homework">Homework question</option><option value="essay">Essay</option><option value="reading">Reading</option><option value="test">Test or exam</option><option value="project">Project</option></select></label>
        <label>Due<input name="due" type="date" required min="${today}"></label></div>
        <button class="btn primary">Add to my plan</button></form>
      ${overdue.length ? `<h3 class="late">Catch up (${overdue.length})</h3><ul class="steps">${overdue.map(row).join("")}</ul>` : ""}
      <h3>Today</h3><ul class="steps">${todays.map(row).join("") || `<li class="muted">Nothing for today. ${items.length ? "Nice work!" : "Add something above."}</li>`}</ul>
      ${upcoming.length ? `<h3>Coming up</h3><ul class="steps upcoming">${upcoming.map((s) => `<li class="step"><span><b>${esc(s.text)}</b><small>${fmt(s.day)} · ${esc(s.it.title)}</small></span></li>`).join("")}</ul>` : ""}
      ${items.length ? `<h3>Everything</h3><ul class="dash-docs">${items.map((it) => { const d = it.steps.filter((s) => s.done).length; return `<li><span>${esc(it.title)} <small class="muted">${it.due ? `due ${fmt(it.due)}` : ""}</small></span><span><progress max="${it.steps.length}" value="${d}"></progress> ${d}/${it.steps.length} <button class="btn small ghost" data-del="${it.id}" aria-label="Remove ${esc(it.title)}">✕</button></span></li>`; }).join("")}</ul>` : ""}
    </div>`;
    root.querySelector("#planForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const type = f.get("type");
      const title = f.get("title").trim();
      if (type === "homework" || type === "essay") {
        const hw = ctx.pages.write.create({ question: title, due: f.get("due") });
        add({ title, due: f.get("due"), type, hwId: hw.id });
      } else add({ title, due: f.get("due"), type });
      toast("Added. Your steps are spread out until the due date.");
      draw();
    });
    root.querySelectorAll("input[type=checkbox]").forEach((c) => c.addEventListener("change", () => {
      const it = items.find((x) => x.id === c.dataset.it);
      const s = it?.steps.find((x) => x.id === c.dataset.s);
      if (!s) return;
      s.done = c.checked; save(); ctx.progress.log("sessions");
      if (it.steps.every((x) => x.done)) { ctx.confetti?.(); toast(`"${it.title}" is all done!`); }
      setTimeout(draw, 350);
    }));
    root.querySelectorAll("[data-focus]").forEach((b) => b.addEventListener("click", () => ctx.focus?.open?.()));
    root.querySelectorAll("[data-hw]").forEach((b) => b.addEventListener("click", () => ctx.pages.write.open(b.dataset.hw)));
    root.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => { items = items.filter((x) => x.id !== b.dataset.del); save(); draw(); }));
  }

  return {
    onShow: draw,
    addHomework: (hw) => add({ title: hw.question.slice(0, 80), subject: hw.subject, due: hw.due, type: hw.decoded.targetWords >= 400 ? "essay" : "homework", hwId: hw.id, assignmentId: hw.assignmentId }),
    add,
    completeHomework: (hwId) => { const it = items.find((x) => x.hwId === hwId); if (it) { it.steps.forEach((s) => (s.done = true)); save(); } },
    dueToday: () => load().flatMap((it) => it.steps).filter((s) => !s.done && s.day <= dayStr(new Date())).length,
  };
}
