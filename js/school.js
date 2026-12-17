// Lumen Class: teacher and student screens. Talks to /api/school.
import { newCard, mastery } from "./srs.js";
import { SAMPLES } from "./samples.js";
import { makeCards } from "./offline.js";

const KEY = "lumen.school";
const load = () => { try { return { teacher: [], student: [], ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { teacher: [], student: [] }; } };

async function api(action, body) {
  const r = await fetch("/api/school", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) }).catch(() => null);
  if (!r) throw new Error("Can't reach the class server. Check your connection.");
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong.");
  return j;
}

export function initSchool(ctx) {
  const { esc, toast } = ctx;
  const root = document.querySelector("#page-school");
  let st = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  let role = st.teacher.length && !st.student.length ? "teacher" : "student";
  let activeTeacher = 0;
  const asgToken = {}; // assignment id -> student token
  const fmt = (d) => (d ? new Date(String(d).slice(0, 10) + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "");

  function shell(inner) {
    root.innerHTML = `<div class="page-inner school">
      <header class="page-head"><h1>Class</h1><p class="muted">Teachers set homework and classwork; students do it in Lumen with all the reading and focus tools, and teachers see real progress. No emails or passwords: just a class code.</p></header>
      <div class="seg" role="tablist"><button role="tab" aria-selected="${role === "student"}" data-role="student">I'm a student</button><button role="tab" aria-selected="${role === "teacher"}" data-role="teacher">I'm a teacher</button></div>
      <div id="schoolBody">${inner}</div></div>`;
    root.querySelectorAll("[data-role]").forEach((b) => b.addEventListener("click", () => { role = b.dataset.role; draw(); }));
  }

  const err = (e) => toast(e.message, 5000);

  /* ================= Student ================= */
  async function drawStudent() {
    const joinCode = sessionStorage.getItem("lumen.join") ?? "";
    const joinForm = `<form class="hw-new" id="joinForm"><h3>Join a class</h3><div class="row3"><label>Class code<input name="code" required maxlength="8" value="${esc(joinCode)}" placeholder="ABC234" style="text-transform:uppercase"></label><label>Your first name<input name="name" required maxlength="40" autocomplete="given-name"></label></div><button class="btn primary">Join</button><p class="muted small">Only your first name is shared with your teacher.</p></form>`;
    if (!st.student.length) { shell(joinForm); wireJoin(); return; }
    shell(`<div id="classes"><p class="muted">Loading your classes...</p></div><details class="peek" ${joinCode ? "open" : ""}><summary>Join another class</summary>${joinForm}</details>`);
    wireJoin();
    const box = root.querySelector("#classes");
    const parts = [];
    for (const s of st.student) {
      try {
        const v = await api("student_view", { token: s.token });
        v.assignments.forEach((a) => { asgToken[a.id] = s.token; ctx.pages.plan.add({ title: a.title, due: a.due ? String(a.due).slice(0, 10) : "", type: a.question ? "homework" : a.reading_text ? "reading" : "homework", assignmentId: a.id }); });
        parts.push(`<section class="class-card"><h2>${esc(v.class.name)} <small class="muted">${esc([v.class.teacher, v.class.school].filter(Boolean).join(" · "))}</small></h2>
          <ul class="asg-list">${v.assignments.map((a) => `<li class="asg"><div><span class="tag ${a.kind}">${a.kind === "classwork" ? "Classwork" : "Homework"}</span> <b>${esc(a.title)}</b>
            ${a.due ? `<small class="muted"> · due ${fmt(a.due)}</small>` : ""}${a.instructions ? `<p class="muted">${esc(a.instructions)}</p>` : ""}
            ${a.feedback ? `<p class="feedback">💬 Your teacher: ${esc(a.feedback)}</p>` : ""}</div>
            <div class="asg-actions"><span class="status ${a.status ?? "todo"}">${a.status === "done" ? "Done ✓" : a.status === "started" ? "Started" : "To do"}</span><button class="btn small primary" data-start="${a.id}">${a.status ? "Continue" : "Start"}</button></div></li>`).join("") || `<li class="muted">No assignments yet.</li>`}</ul></section>`);
        s._view = v;
      } catch (e) { parts.push(`<section class="class-card"><h2>${esc(s.className)}</h2><p class="muted">${esc(e.message)}</p><button class="btn small" data-leave="${esc(s.token)}">Leave this class</button></section>`); }
    }
    box.innerHTML = parts.join("");
    box.querySelectorAll("[data-start]").forEach((b) => b.addEventListener("click", () => start(Number(b.dataset.start))));
    box.querySelectorAll("[data-leave]").forEach((b) => b.addEventListener("click", () => { st.student = st.student.filter((x) => x.token !== b.dataset.leave); save(); draw(); }));
  }

  function wireJoin() {
    root.querySelector("#joinForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      ctx.busy(e.submitter ?? e.target.querySelector("button"), async () => {
        try {
          const r = await api("join", { code: f.get("code"), name: f.get("name") });
          st.student.push({ token: r.token, className: r.className, code: String(f.get("code")).toUpperCase() });
          save(); sessionStorage.removeItem("lumen.join");
          toast(`You joined ${r.className}!`); ctx.confetti?.(); draw();
        } catch (er) { err(er); }
      });
    });
  }

  function findAssignment(id) {
    for (const s of st.student) { const a = s._view?.assignments.find((x) => x.id === id); if (a) return a; }
    return null;
  }

  async function start(id) {
    const a = findAssignment(id);
    if (!a) return;
    const token = asgToken[id];
    let doc = null;
    if (a.reading_text) {
      doc = ctx.state.docs.find((d) => d.assignmentId === id);
      if (!doc) {
        const uid = () => Math.random().toString(36).slice(2, 10);
        doc = { id: uid(), title: a.reading_title || a.title, subject: "From your teacher", text: a.reading_text, created: Date.now(), assignmentId: id, cards: (a.cards ?? []).map((c) => newCard({ id: uid(), ...c })) };
        ctx.state.docs.unshift(doc); ctx.saveDocs();
      }
    }
    if (!a.status) api("submit", { token, assignmentId: id, status: "started", answer: "", stats: {} }).catch(() => {});
    if (a.question) {
      let hw = ctx.pages.write.list().find((h) => h.assignmentId === id);
      if (!hw) hw = ctx.pages.write.create({ question: a.question, due: a.due ? String(a.due).slice(0, 10) : "", docId: doc?.id ?? "", assignmentId: id, noPaste: a.no_paste });
      ctx.pages.write.open(hw.id);
    } else if (doc) {
      ctx.showPage("read"); ctx.openDoc(doc.id);
      toast("When you've read it and practised the cards, come back to Class and press Continue to hand it in.", 6000);
      a._readingOnly = true;
      setTimeout(() => offerDone(a, doc, token), 0);
    }
  }

  // For reading-only assignments: a "hand it in" button that sends reading progress.
  function offerDone(a, doc, token) {
    const host = document.querySelector("#doc .doc-actions");
    if (!host || host.querySelector("[data-handin]")) return;
    const b = document.createElement("button");
    b.className = "btn small primary"; b.dataset.handin = a.id; b.textContent = "Hand in to teacher";
    b.addEventListener("click", () => ctx.busy(b, async () => {
      const fl = (doc.fluency ?? []).at(-1);
      await api("submit", { token, assignmentId: a.id, status: "done", answer: "", stats: { cards: doc.cards?.length ?? 0, mastery: mastery(doc.cards ?? []), wcpm: fl?.wcpm ?? null, accuracy: fl?.accuracy ?? null } });
      toast("Handed in ✓"); b.remove(); ctx.confetti?.();
    }));
    host.prepend(b);
  }

  /* ================= Teacher ================= */
  async function drawTeacher() {
    const createForm = `<form class="hw-new" id="createClass"><h3>Create a class</h3><div class="row3"><label>Class name<input name="name" required placeholder="Year 9 Science"></label><label>School<input name="school" placeholder="Optional"></label><label>Your name<input name="teacher" placeholder="Ms Rao"></label></div><button class="btn primary">Create class</button></form>
      <details class="peek"><summary>Already have a class? Sign in on this device</summary><form class="hw-new" id="signIn"><div class="row3"><label>Class code<input name="code" required></label><label>Teacher key<input name="key" type="password" required></label></div><button class="btn">Sign in</button></form></details>`;
    if (!st.teacher.length) { shell(createForm); wireTeacherForms(); return; }
    const t = st.teacher[activeTeacher] ?? st.teacher[0];
    shell(`<div class="row">${st.teacher.length > 1 ? `<select id="tPick">${st.teacher.map((x, i) => `<option value="${i}" ${i === activeTeacher ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : ""}</div><div id="tBody"><p class="muted">Loading class...</p></div><details class="peek"><summary>Add another class</summary>${createForm}</details>`);
    wireTeacherForms();
    root.querySelector("#tPick")?.addEventListener("change", (e) => { activeTeacher = Number(e.target.value); draw(); });
    let v;
    try { v = await api("teacher_view", { code: t.code, key: t.key }); } catch (e) { root.querySelector("#tBody").innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
    const joinUrl = `${location.origin}/#join=${v.class.code}`;
    const subsFor = (aid) => v.submissions.filter((s) => s.assignment_id === aid);
    root.querySelector("#tBody").innerHTML = `
      <section class="class-card"><h2>${esc(v.class.name)}</h2>
        <div class="code-box"><div><small>Class code</small><b>${esc(v.class.code)}</b></div><div class="share-row"><input readonly value="${esc(joinUrl)}" aria-label="Join link"><button class="btn small" id="copyJoin">Copy join link</button></div></div>
        <p class="muted small">Your teacher key (keep it private, it's how you sign in on another device): <button class="link" id="showKey">show</button> <code id="keyOut" hidden>${esc(t.key)}</code></p></section>
      <section class="class-card"><h3>Set work</h3><form class="hw-new" id="assignForm">
        <div class="seg small"><label><input type="radio" name="kind" value="homework" checked> Homework</label><label><input type="radio" name="kind" value="classwork"> Classwork</label></div>
        <label>Title<input name="title" required placeholder="Causes of the French Revolution"></label>
        <label>Question for a written answer (optional)<textarea name="question" rows="2" placeholder="Explain why the French Revolution began. (6 marks)"></textarea></label>
        <label>Instructions (optional)<input name="instructions" placeholder="Use the reading for evidence."></label>
        <div class="row3"><label>Attach a reading from your library<select name="doc"><option value="">None</option>${ctx.state.docs.map((d) => `<option value="${d.id}">${esc(d.title)}${d.cards?.length ? ` (${d.cards.length} cards)` : ""}</option>`).join("")}</select></label>
        <label>Due<input name="due" type="date"></label><label class="inline"><input type="checkbox" name="noPaste"> Turn off pasting</label></div>
        <p class="muted small">Written answers go through the homework coach: five stages, each ending with a checkpoint, and you see how the answer was written (typed or pasted, time spent, checkpoints passed).</p>
        <button class="btn primary">Assign to class</button></form></section>
      <section class="class-card"><h3>Assignments</h3>${v.assignments.map((a) => {
        const subs = subsFor(a.id); const done = subs.filter((s) => s.status === "done").length;
        return `<details class="asg-t"><summary><span class="tag ${a.kind}">${a.kind === "classwork" ? "Classwork" : "Homework"}</span> <b>${esc(a.title)}</b> <span class="muted">${a.due ? `due ${fmt(a.due)} · ` : ""}${done}/${v.students.length} done</span></summary>
          ${a.question ? `<p class="muted">Question: ${esc(a.question)}</p>` : ""}${a.reading_title ? `<p class="muted">Reading: ${esc(a.reading_title)} (${a.card_count} cards)</p>` : ""}
          <table class="subs"><thead><tr><th>Student</th><th>Status</th><th>Work record</th><th></th></tr></thead><tbody>${v.students.map((s) => {
            const sub = subs.find((x) => x.student_id === s.id); const stt = sub?.stats ?? {}; const ig = stt.integrity;
            const rec = ig ? `<span class="integ ${ig.level}">${ig.level === "ok" ? "Own work ✓" : ig.level === "check" ? "Check" : "Mostly pasted"}</span> ${ig.words} words · ${ig.minutes} min · ${stt.checkpoints ?? 0} checkpoints${stt.viva ? `<br>🎙️ Talked it through: <b>${esc({ strong: "explained well", some: "partly", unclear: "couldn't explain" }[stt.viva.level] ?? "")}</b>${stt.viva.typed ? " (typed)" : ""}<br><small>${esc(stt.viva.summary ?? "")}</small>` : ""}${ig.notes?.length ? `<br><small>${esc(ig.notes.join("; "))}</small>` : ""}`
              : stt.mastery != null ? `${stt.mastery}% cards learned${stt.wcpm ? ` · reads ${stt.wcpm} wpm, ${stt.accuracy}% accurate` : ""}` : "";
            return `<tr><td>${esc(s.name)}</td><td><span class="status ${sub?.status ?? "todo"}">${sub?.status === "done" ? "Done" : sub?.status === "started" ? "Started" : "Not started"}</span></td><td>${rec}</td>
              <td>${sub ? `<button class="btn small" data-sub="${sub.id}">${sub.answer ? "Read answer" : "Feedback"}</button>` : ""}</td></tr>`;
          }).join("") || `<tr><td colspan="4" class="muted">No students yet: share the class code.</td></tr>`}</tbody></table>
          <button class="btn small ghost" data-del="${a.id}">Delete assignment</button></details>`;
      }).join("") || `<p class="muted">Nothing assigned yet.</p>`}</section>
      <section class="class-card"><h3>Students (${v.students.length})</h3><ul class="chips">${v.students.map((s) => `<li class="chip">${esc(s.name)} <button class="link" data-rm="${s.id}" aria-label="Remove ${esc(s.name)}">✕</button></li>`).join("") || `<li class="muted">Share the code <b>${esc(v.class.code)}</b> or the join link with your class.</li>`}</ul></section>`;

    const tb = root.querySelector("#tBody");
    tb.querySelector("#copyJoin").addEventListener("click", () => navigator.clipboard.writeText(joinUrl).then(() => toast("Join link copied.")));
    tb.querySelector("#showKey").addEventListener("click", (e) => { tb.querySelector("#keyOut").hidden = false; e.target.remove(); });
    tb.querySelector("#assignForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const doc = ctx.state.docs.find((d) => d.id === f.get("doc"));
      if (!f.get("question").trim() && !doc) { toast("Add a question, attach a reading, or both."); return; }
      ctx.busy(e.target.querySelector(".btn.primary"), async () => {
        try {
          await api("assign", { code: t.code, key: t.key, kind: f.get("kind"), title: f.get("title"), question: f.get("question"), instructions: f.get("instructions"), due: f.get("due"), noPaste: f.get("noPaste") === "on",
            readingTitle: doc?.title, readingText: doc?.text, cards: (doc?.cards ?? []).map((c) => ({ q: c.q, a: c.a, wrong: c.wrong })) });
          toast("Assigned ✓"); draw();
        } catch (er) { err(er); }
      });
    });
    tb.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => { if (!confirm("Delete this assignment and its submissions?")) return; try { await api("delete_assignment", { code: t.code, key: t.key, id: b.dataset.del }); draw(); } catch (e) { err(e); } }));
    tb.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", async () => { if (!confirm("Remove this student from the class?")) return; try { await api("remove_student", { code: t.code, key: t.key, id: b.dataset.rm }); draw(); } catch (e) { err(e); } }));
    tb.querySelectorAll("[data-sub]").forEach((b) => b.addEventListener("click", () => {
      const sub = v.submissions.find((x) => x.id === Number(b.dataset.sub));
      const s = v.students.find((x) => x.id === sub.student_id);
      ctx.openStudy(`${s?.name ?? "Student"}'s work`);
      ctx.stage().innerHTML = `<div class="wiz">${sub.answer ? `<div class="final">${sub.answer.split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : `<p class="muted">No written answer for this one.</p>`}
        ${sub.stats?.viva?.questions ? `<h4>Talk it through</h4>${sub.stats.viva.questions.map((q, k) => `<p><b>${esc(q)}</b><br>${esc(sub.stats.viva.answers?.[k] ?? "")}</p>`).join("")}` : ""}
        <label>Feedback for ${esc(s?.name ?? "the student")}<textarea id="fbText" rows="3">${esc(sub.feedback ?? "")}</textarea></label>
        <div class="modal-actions"><button class="btn" id="fbHear">🔊 Read aloud</button><button class="btn primary" id="fbSave">Send feedback</button></div></div>`;
      ctx.stage().querySelector("#fbHear").addEventListener("click", () => ctx.speaker.say(sub.answer ?? ""));
      ctx.stage().querySelector("#fbSave").addEventListener("click", async (e) => { try { await api("feedback", { code: t.code, key: t.key, id: sub.id, feedback: ctx.stage().querySelector("#fbText").value }); toast("Feedback sent."); ctx.closeStudy(); draw(); } catch (er) { err(er); } });
    }));
  }

  function wireTeacherForms() {
    root.querySelectorAll("#createClass").forEach((form) => form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(form);
      ctx.busy(form.querySelector("button"), async () => {
        try {
          const r = await api("create_class", { name: f.get("name"), school: f.get("school"), teacher: f.get("teacher") });
          st.teacher.push({ code: r.code, key: r.key, name: r.name }); activeTeacher = st.teacher.length - 1; save();
          toast(`Class created. Code: ${r.code}`, 6000); draw();
        } catch (er) { err(er); }
      });
    }));
    root.querySelector("#signIn")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      ctx.busy(e.target.querySelector("button"), async () => {
        try {
          const v = await api("teacher_view", { code: f.get("code"), key: f.get("key") });
          st.teacher.push({ code: v.class.code, key: String(f.get("key")), name: v.class.name }); activeTeacher = st.teacher.length - 1; save(); draw();
        } catch (er) { err(er); }
      });
    });
  }

  function draw() { st = load(); return role === "teacher" ? drawTeacher() : drawStudent(); }

  // Join links: /#join=CODE opens the Class page with the code filled in.
  const m = location.hash.match(/^#join=([A-Za-z0-9]{4,10})$/);
  if (m) { sessionStorage.setItem("lumen.join", m[1].toUpperCase()); history.replaceState(null, "", location.pathname); role = "student"; setTimeout(() => ctx.showPage("school"), 0); }

  // Demo links: /#demo sets up a sample class on this device (teacher + you as a student + three sample classmates),
  // so a demo or a judge can see the whole school flow in one click.
  const demoFromHash = () => {
    if (location.hash !== "#demo") return;
    history.replaceState(null, "", location.pathname);
    setTimeout(() => setupDemo().catch(err), 0);
  };
  demoFromHash();
  addEventListener("hashchange", demoFromHash);

  async function setupDemo() {
    if (!confirm("Set up a sample class on this device? It adds a demo class with you as a student and three sample classmates.")) return;
    toast("Setting up the demo class...", 8000);
    st = load();
    st.teacher = st.teacher.filter((t) => !t.demo);
    st.student = st.student.filter((s) => !s.demo);
    const c = await api("create_class", { name: "Year 8 Science", school: "Lumen Demo School", teacher: "Ms Rao" });
    const reading = SAMPLES[0];
    const due = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
    await api("assign", { code: c.code, key: c.key, kind: "homework", title: "How do plants make food?",
      question: "Explain how a plant makes its own food, and why it needs light. (6 marks)",
      instructions: "Use the reading for evidence, and write it in your own words.", due, noPaste: true,
      readingTitle: reading.title, readingText: reading.text, cards: makeCards(reading.text, 6).map((x) => ({ q: x.q, a: x.a, wrong: x.wrong })) });
    await api("assign", { code: c.code, key: c.key, kind: "classwork", title: "Read: photosynthesis",
      instructions: "Read it aloud with Read along, then practise the flashcards.", readingTitle: reading.title, readingText: reading.text,
      cards: makeCards(reading.text, 6).map((x) => ({ q: x.q, a: x.a, wrong: x.wrong })) });
    const v = await api("teacher_view", { code: c.code, key: c.key });
    const hw = v.assignments.find((a) => a.question);
    const cw = v.assignments.find((a) => !a.question);
    const classmates = [
      { name: "Asha", hw: { status: "done", stats: { checkpoints: 7, integrity: { level: "ok", words: 182, minutes: 24, notes: [] }, viva: { level: "strong", summary: "Explained clearly how light powers the plant to turn carbon dioxide and water into glucose.", typed: false, questions: ["You wrote that chlorophyll absorbs light. What does the plant use that energy for?"], answers: ["It uses the energy to split water and then to turn carbon dioxide into sugar, glucose, in the Calvin cycle."] } },
          answer: "A plant makes its own food by photosynthesis. In its leaves, chlorophyll absorbs light energy, mostly red and blue light.\n\nThe plant uses that energy to split water, which releases oxygen, and then to turn carbon dioxide from the air into glucose. That is why it needs light: without it there is no energy to make sugar." },
        cw: { status: "done", stats: { cards: 6, mastery: 83, wcpm: 118, accuracy: 96 } } },
      { name: "Ravi", hw: { status: "done", stats: { checkpoints: 2, integrity: { level: "flag", words: 241, minutes: 3, notes: ["64% of the text was pasted in", "written very fast (80 words a minute)"] }, viva: { level: "unclear", summary: "Couldn't say in his own words what the Calvin cycle does.", typed: false, questions: ["You mention the Calvin cycle. In your own words, what happens in it?"], answers: ["Um, it's the second stage, I'm not sure."] } },
          answer: "Photosynthesis is the process by which green plants, algae and some bacteria convert light energy into chemical energy that is stored in glucose..." },
        cw: { status: "done", stats: { cards: 6, mastery: 50, wcpm: 92, accuracy: 89 } } },
      { name: "Mia", hw: { status: "started", stats: {} }, cw: null },
    ];
    for (const m of classmates) {
      const j = await api("join", { code: c.code, name: m.name });
      await api("submit", { token: j.token, assignmentId: hw.id, status: m.hw.status, answer: m.hw.answer ?? "", stats: m.hw.stats });
      if (m.cw) await api("submit", { token: j.token, assignmentId: cw.id, status: m.cw.status, answer: "", stats: m.cw.stats });
    }
    const me = await api("join", { code: c.code, name: "Sam" });
    st.teacher.push({ code: c.code, key: c.key, name: c.name, demo: true });
    st.student.push({ token: me.token, className: c.name, code: c.code, demo: true });
    save();
    activeTeacher = st.teacher.length - 1;
    role = "student";
    ctx.showPage("school");
    toast(`Demo class ready (code ${c.code}). You're "Sam" in Year 8 Science. Switch to "I'm a teacher" to see the class.`, 9000);
  }

  return {
    onShow: draw,
    async submit(assignmentId, { answer, stats }) {
      let token = asgToken[assignmentId];
      if (!token) { await drawStudent(); token = asgToken[assignmentId]; }
      if (!token) throw new Error("Open the Class page and join the class first.");
      await api("submit", { token, assignmentId, status: "done", answer, stats });
    },
  };
}
