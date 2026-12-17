// Homework coach: the student reaches the answer in stages, and every stage ends with a checkpoint
// about that stage. The coach never writes the answer; it records how the answer was written
// (typed vs pasted, time, copied from the source) so students and teachers can see it is the student's own work.
import { stats, splitSentences, keyPoints } from "./offline.js";
import { shuffle } from "./srs.js";
import { decodeQuestion, TEMPLATES, commandCheck, copiedRatio, coverage, newProcess, trackInput, integrity, ownWorkChecks, explainMatches } from "./coach.js";
import { dictate } from "./learn.js";
import { vivaHTML, wireViva, LEVEL } from "./viva.js";
import { judge } from "./aicheck.js";

const KEY = "lumen.homework";
const STAGES = ["Understand", "Ideas", "Plan", "Write", "Review"];
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };

export function initWrite(ctx) {
  const { esc, toast } = ctx;
  const root = document.querySelector("#page-write");
  const uid = () => Math.random().toString(36).slice(2, 10);
  let list = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(list));
  const find = (id) => list.find((h) => h.id === id);

  function create({ question, subject = "", due = "", docId = "", assignmentId = null, classCode = null, noPaste = false }) {
    const decoded = decodeQuestion(question);
    const tpl = TEMPLATES[decoded.template];
    const hw = {
      id: uid(), question, subject, due, docId, assignmentId, classCode, noPaste, created: Date.now(),
      decoded, template: decoded.template, stage: 0, own: "", ideas: "", strongest: "",
      plan: tpl.parts.map((p) => ({ title: p.title, starter: p.starter, note: "" })),
      draft: tpl.parts.map(() => ""), part: 0, passed: {}, process: newProcess(), status: "doing", log: [],
    };
    list.unshift(hw); save();
    return hw;
  }

  /* ---------- List ---------- */
  function home() {
    list = load();
    root.innerHTML = `<div class="page-inner">
      <header class="page-head"><h1>Homework coach</h1>
      <p class="muted">Paste or type your homework question. Lumen helps you get to the answer yourself, in five small stages: <b>${STAGES.join(" → ")}</b>. Each stage ends with a quick check, so you really understand it. Lumen never writes it for you.</p></header>
      <form class="hw-new" id="hwForm">
        <label>Homework question<textarea name="question" rows="3" required placeholder="e.g. Explain why the French Revolution began. (6 marks)"></textarea></label>
        <div class="row3"><label>Subject<input name="subject" placeholder="History"></label><label>Due<input name="due" type="date"></label>
        <label>Use a reading from my library<select name="docId"><option value="">None</option>${ctx.state.docs.map((d) => `<option value="${d.id}">${esc(d.title)}</option>`).join("")}</select></label></div>
        <div class="row"><button class="btn primary">Start</button><button type="button" class="btn" id="hwMic">🎙️ Say the question</button></div>
      </form>
      <h3>Your homework</h3>
      <ul class="hw-list">${list.map((h) => `<li><button class="hw-item" data-id="${h.id}"><b>${esc(h.question.slice(0, 110))}</b>
        <span class="muted">${h.subject ? esc(h.subject) + " · " : ""}${h.status === "done" ? "Finished ✓" : `Stage ${h.stage + 1} of 5: ${STAGES[h.stage]}`}${h.due ? ` · due ${esc(h.due)}` : ""}${h.assignmentId ? " · from your teacher" : ""}</span></button></li>`).join("") || `<li class="muted">Nothing yet.</li>`}</ul></div>`;
    dictate(root.querySelector("#hwMic"), root.querySelector("textarea[name=question]"));
    root.querySelector("#hwForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const hw = create({ question: f.get("question").trim(), subject: f.get("subject").trim(), due: f.get("due"), docId: f.get("docId") });
      ctx.pages.plan?.addHomework?.(hw);
      open(hw.id);
    });
    root.querySelectorAll(".hw-item").forEach((b) => b.addEventListener("click", () => open(b.dataset.id)));
  }

  /* ---------- One homework ---------- */
  function open(id) {
    list = load();
    const hw = find(id);
    if (!hw) return home();
    const doc = ctx.state.docs.find((d) => d.id === hw.docId);
    const stepper = `<ol class="stages">${STAGES.map((s, i) => `<li class="${i < hw.stage || hw.status === "done" ? "done" : i === hw.stage ? "now" : ""}">${i + 1}. ${s}</li>`).join("")}</ol>`;
    const head = `<div class="page-inner hw"><div class="journey-top"><button class="btn small ghost" id="hwBack">← All homework</button>
      <button class="btn small" id="hwHint">💡 Stuck? Get a hint</button></div>
      <blockquote class="hw-q">${esc(hw.question)}</blockquote>${stepper}`;
    const body = [stageUnderstand, stageIdeas, stagePlan, stageWrite, stageReview][hw.status === "done" ? 4 : hw.stage](hw, doc);
    root.innerHTML = head + body + `</div>`;
    root.querySelector("#hwBack").addEventListener("click", home);
    root.querySelector("#hwHint").addEventListener("click", () => ctx.pages.tutor?.ask?.({ mode: "hint", homework: hw, stage: STAGES[hw.stage] }));
    wire[hw.status === "done" ? 4 : hw.stage]?.(hw, doc);
    root.querySelector("h2")?.setAttribute("tabindex", "-1");
    root.querySelector("h2")?.focus();
  }

  const next = (hw) => { hw.stage = Math.min(4, hw.stage + 1); hw.log.push({ t: Date.now(), stage: hw.stage }); save(); ctx.progress.log("sessions"); open(hw.id); };

  // A multiple-choice checkpoint. Calls done() when answered right (any number of tries).
  function mc(el, q, done) {
    const opts = shuffle([q.a, ...q.wrong]);
    el.innerHTML = `<fieldset class="cq"><legend>${esc(q.q)}</legend>${opts.map((o) => `<button type="button" class="opt" data-ok="${o === q.a}">${esc(o)}</button>`).join("")}<p class="cq-fb" aria-live="polite"></p></fieldset>`;
    el.querySelectorAll(".opt").forEach((o) => o.addEventListener("click", () => {
      const fb = el.querySelector(".cq-fb");
      if (o.dataset.ok === "true") { o.classList.add("right"); el.querySelectorAll(".opt").forEach((x) => (x.disabled = true)); fb.textContent = "Correct!"; done(); }
      else { o.classList.add("wrong"); o.disabled = true; fb.textContent = "Not quite, try again."; }
    }));
  }

  /* Stage 1: understand the question */
  function stageUnderstand(hw) {
    const d = hw.decoded;
    return `<h2>Stage 1: Understand the question</h2>
      <div class="decode">${d.commands.length ? d.commands.map((c) => `<p><b class="cmd">${esc(c.word)}</b> ${esc(c.meaning)}</p>`).join("") : `<p>No command word found. Ask yourself: does it want me to describe, explain, or decide something?</p>`}
      <p class="muted">Suggested shape: <b>${esc(TEMPLATES[hw.template].name)}</b> · about <b>${d.targetWords} words</b>${d.marks ? ` for ${d.marks} marks` : ""}.</p>
      <label class="inline">Change the shape <select id="tplPick">${Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}" ${k === hw.template ? "selected" : ""}>${t.name}</option>`).join("")}</select></label></div>
      <h3>Checkpoint</h3><div id="ck1"></div>
      <label>Now say what the question is asking, in your own words<textarea id="own" rows="2" placeholder="It wants me to...">${esc(hw.own)}</textarea></label>
      <p class="note" id="ownFb" aria-live="polite"></p>
      <div class="row"><button class="btn primary" id="go" disabled>Next: ideas →</button></div>`;
  }

  /* Stage 2: collect ideas and evidence */
  function stageIdeas(hw, doc) {
    const points = doc ? keyPoints(doc.text, 6) : [];
    return `<h2>Stage 2: Collect ideas</h2>
      <p>Write every idea you have, one per line. Short notes are fine. ${doc ? "Tap a key point from your reading to add it as evidence." : ""}</p>
      ${points.length ? `<div class="evidence">${points.map((p, i) => `<button class="chip ev" data-i="${i}">+ ${esc(p)}</button>`).join("")}</div>` : ""}
      <textarea id="ideas" rows="7" placeholder="- idea\n- evidence: ...">${esc(hw.ideas)}</textarea>
      <div class="row"><button class="btn" id="mic">🎙️ Say ideas</button><button class="btn" id="learnIt">🔭 Learn more about this topic</button></div>
      <h3>Checkpoint</h3>
      <label>Which idea is your strongest, and why? (one sentence)<textarea id="strong" rows="2">${esc(hw.strongest)}</textarea></label>
      <p class="note" id="fb" aria-live="polite"></p>
      <div class="row"><button class="btn primary" id="go">Next: plan →</button></div>`;
  }

  /* Stage 3: plan each part */
  function stagePlan(hw) {
    return `<h2>Stage 3: Plan it</h2>
      <p>For each part, write one line: what will you say there? Use your ideas from stage 2.</p>
      <details class="peek"><summary>See my ideas</summary><pre>${esc(hw.ideas)}</pre></details>
      ${hw.plan.map((p, i) => `<label class="plan-part"><span>${i + 1}. ${esc(p.title)}</span><input data-i="${i}" value="${esc(p.note)}" placeholder="${esc(p.starter)}"></label>`).join("")}
      <h3>Checkpoint</h3><div id="ck3"></div><p class="note" id="fb" aria-live="polite"></p>
      <div class="row"><button class="btn primary" id="go">Next: write →</button></div>`;
  }

  /* Stage 4: write one part at a time */
  function stageWrite(hw) {
    const i = hw.part;
    const p = hw.plan[i];
    return `<h2>Stage 4: Write part ${i + 1} of ${hw.plan.length}: ${esc(p.title)}</h2>
      <p class="muted">Your plan for this part: <b>${esc(p.note || "(empty)")}</b>. Starter idea: <i>${esc(p.starter)}</i></p>
      ${hw.noPaste ? `<p class="gentle small">Your teacher turned off pasting for this homework. Type or speak your answer.</p>` : ""}
      <textarea id="draft" rows="9" class="draft" spellcheck="true" aria-describedby="wc">${esc(hw.draft[i])}</textarea>
      <div class="row"><span id="wc" class="muted"></span><span class="spacer"></span><button class="btn" id="mic">🎙️ Say it</button><button class="btn" id="hear">🔊 Read it back</button></div>
      <section id="partCheck" hidden><h3>Checkpoint: your own words</h3><p class="muted">Your draft is hidden for a moment. Answer from memory.</p><div id="ck4"></div></section>
      <p class="note" id="fb" aria-live="polite"></p>
      <div class="row">${i > 0 ? `<button class="btn" id="prev">← Part ${i}</button>` : ""}<button class="btn primary" id="go">${i + 1 < hw.plan.length ? "Check this part →" : "Check this part and review →"}</button></div>`;
  }

  /* Stage 5: review and finish */
  function stageReview(hw, doc) {
    const text = hw.draft.join("\n\n");
    const st = stats(text);
    const long = splitSentences(text).filter((s) => s.split(/\s+/).length > 30);
    const cov = coverage(text, hw.decoded.focus);
    const emptyParts = hw.plan.filter((_, i) => hw.draft[i].trim().split(/\s+/).filter(Boolean).length < 15);
    const integ = integrity(hw.process, text, doc?.text ?? "");
    const pct = Math.round((st.words / hw.decoded.targetWords) * 100);
    const done = hw.status === "done";
    return `<h2>${done ? "Finished ✓" : "Stage 5: Review"}</h2>
      <ul class="checks">
        <li class="${pct >= 80 && pct <= 140 ? "ok" : "warn"}">Length: ${st.words} words (aim for about ${hw.decoded.targetWords})</li>
        <li class="${emptyParts.length ? "warn" : "ok"}">${emptyParts.length ? `These parts look short: ${emptyParts.map((p) => esc(p.title)).join("; ")}` : "Every part of your plan has a paragraph"}</li>
        <li class="${cov.ratio >= 0.5 ? "ok" : "warn"}">${cov.ratio >= 0.5 ? "You answer the words in the question" : `Make sure you answer the question: mention ${esc(cov.missing.slice(0, 3).join(", "))}`}</li>
        <li class="${long.length ? "warn" : "ok"}">${long.length ? `${long.length} very long sentence${long.length > 1 ? "s" : ""}: try splitting them` : "Sentences are a good length"}</li>
        <li class="ok">Reading level: grade ${st.grade}</li>
      </ul>
      <div class="row"><button class="btn" id="hearAll">🔊 Read my answer to me</button><button class="btn" id="lt">Check spelling and grammar</button></div>
      <p class="muted small">Spelling and grammar uses the free LanguageTool service, which receives your text to check it.</p>
      <div id="ltOut" aria-live="polite"></div>
      ${vivaHTML(hw, esc)}
      <h3>Your writing record</h3>
      <div class="integrity ${integ.level}"><b>${integ.level === "ok" ? "Written by you ✓" : integ.level === "check" ? "Worth a look" : "Lots of this wasn't written here"}</b>
        ${hw.viva?.result ? `<span>Talk it through: ${LEVEL[hw.viva.result.level]}</span>` : ""}
        <span>${integ.minutes} min writing · ${Math.round((1 - integ.pastedShare) * 100)}% typed or spoken · ${hw.process.pastes.length} paste${hw.process.pastes.length === 1 ? "" : "s"} · ${Object.keys(hw.passed).length} checkpoints passed</span>
        ${integ.notes.length ? `<span>${esc(integ.notes.join("; "))}</span>` : ""}
        <small>${hw.assignmentId ? "Your teacher sees this record with your answer." : "If you share this with a teacher, this record goes with it."}</small></div>
      <details class="peek" open><summary>My answer</summary><div class="final">${hw.draft.map((t) => `<p>${esc(t)}</p>`).join("")}</div></details>
      <div class="row">${done ? "" : `<button class="btn" id="edit">← Edit a part</button>`}<button class="btn" id="copy">Copy my answer</button>
      ${hw.assignmentId ? `<button class="btn primary" id="submit" ${hw.viva?.result ? "" : "disabled title=\"Talk it through first\""}>${done ? "Submit again" : "Submit to my teacher"}</button>` : done ? "" : `<button class="btn primary" id="finish">I'm finished</button>`}</div>`;
  }

  /* ---------- Behaviour for each stage ---------- */
  function trackDraft(ta, hw, onChange) {
    let before = ta.value.length;
    let pasting = false;
    ta.addEventListener("paste", (e) => {
      const txt = e.clipboardData?.getData("text") ?? "";
      if (hw.noPaste && txt.length > 20) { e.preventDefault(); toast("Pasting is turned off for this homework. Type or speak it in your own words."); return; }
      pasting = true;
      if (txt.length > 150) toast("Pasted text shows up in your writing record. It's best to put ideas in your own words.", 5000);
    });
    ta.addEventListener("input", (e) => {
      const inserted = Math.max(0, ta.value.length - before);
      const dictated = e.detail?.dictated;
      hw.process = trackInput(hw.process, { inserted: dictated ? 0 : inserted, isPaste: pasting });
      if (dictated) hw.process.typed += inserted; // speaking counts as the student's own words
      pasting = false; before = ta.value.length;
      onChange?.();
    });
  }

  const wire = [
    (hw) => {
      root.querySelector("#tplPick").addEventListener("change", (e) => {
        hw.template = e.target.value;
        hw.plan = TEMPLATES[hw.template].parts.map((p) => ({ title: p.title, starter: p.starter, note: "" }));
        hw.draft = hw.plan.map(() => ""); hw.part = 0; save();
      });
      const q = commandCheck(hw.decoded);
      let mcOk = !q;
      const own = root.querySelector("#own");
      const check = () => {
        const n = own.value.trim().split(/\s+/).filter(Boolean).length;
        const copied = copiedRatio(own.value, hw.question, 4);
        const fb = root.querySelector("#ownFb");
        const ownOk = n >= 6 && copied < 0.5;
        fb.textContent = n < 6 ? "Write at least a short sentence." : copied >= 0.5 ? "That's mostly the question's own words. Try saying it differently." : "Nice, that shows you understand it.";
        root.querySelector("#go").disabled = !(ownOk && mcOk);
        return ownOk;
      };
      if (q) mc(root.querySelector("#ck1"), q, () => { mcOk = true; check(); });
      else root.querySelector("#ck1").innerHTML = `<p class="muted">No command word to check here.</p>`;
      own.addEventListener("input", check);
      check();
      root.querySelector("#go").addEventListener("click", () => { if (!check()) return; hw.own = own.value; hw.passed.understand = Date.now(); next(hw); });
    },
    (hw, doc) => {
      const ta = root.querySelector("#ideas");
      dictate(root.querySelector("#mic"), ta);
      const points = doc ? keyPoints(doc.text, 6) : [];
      root.querySelectorAll(".ev").forEach((b) => b.addEventListener("click", () => { ta.value = `${ta.value.replace(/\s*$/, "")}\n- evidence: ${points[b.dataset.i]}`.trim(); b.disabled = true; }));
      root.querySelector("#learnIt").addEventListener("click", () => { hw.ideas = ta.value; save(); ctx.showPage("learn"); });
      root.querySelector("#go").addEventListener("click", () => {
        const ideas = ta.value.split("\n").map((l) => l.replace(/^[-*•\s]+/, "").trim()).filter((l) => l.split(/\s+/).length >= 2);
        const strong = root.querySelector("#strong").value.trim();
        const fb = root.querySelector("#fb");
        if (ideas.length < 3) { fb.textContent = `You have ${ideas.length} idea${ideas.length === 1 ? "" : "s"}. Aim for at least 3: tap "Stuck?" for a hint.`; return; }
        if (strong.split(/\s+/).length < 6 || !/because|as|since|so|shows|proves|means/i.test(strong)) { fb.textContent = "In the checkpoint, say which idea is strongest and why (use \"because\")."; return; }
        hw.ideas = ta.value; hw.strongest = strong; hw.passed.ideas = Date.now(); next(hw);
      });
    },
    (hw) => {
      root.querySelectorAll(".plan-part input").forEach((inp) => inp.addEventListener("input", () => { hw.plan[inp.dataset.i].note = inp.value; save(); }));
      const parts = hw.plan.map((p) => p.title);
      let mcOk = false;
      const last = parts.at(-1);
      mc(root.querySelector("#ck3"), { q: "Which part should give your final answer to the question?", a: last, wrong: shuffle(parts.slice(0, -1)).slice(0, 2) }, () => (mcOk = true));
      root.querySelector("#go").addEventListener("click", () => {
        const fb = root.querySelector("#fb");
        const thin = hw.plan.findIndex((p) => p.note.trim().split(/\s+/).filter(Boolean).length < 3);
        if (thin >= 0) { fb.textContent = `Part ${thin + 1} needs a plan line (at least a few words).`; return; }
        if (!mcOk) { fb.textContent = "Answer the checkpoint question first."; return; }
        hw.passed.plan = Date.now(); hw.part = 0; next(hw);
      });
    },
    (hw) => {
      const ta = root.querySelector("#draft");
      const wc = root.querySelector("#wc");
      const per = Math.round(hw.decoded.targetWords / hw.plan.length);
      const count = () => { const n = ta.value.trim().split(/\s+/).filter(Boolean).length; wc.textContent = `${n} words (about ${per} for this part)`; return n; };
      trackDraft(ta, hw, () => { hw.draft[hw.part] = ta.value; save(); count(); });
      count();
      dictate(root.querySelector("#mic"), ta);
      root.querySelector("#hear").addEventListener("click", () => ctx.speaker.say(ta.value));
      root.querySelector("#prev")?.addEventListener("click", () => { hw.part--; save(); open(hw.id); });
      const go = root.querySelector("#go");
      go.addEventListener("click", () => {
        const fb = root.querySelector("#fb");
        if (count() < Math.min(15, per)) { fb.textContent = "Write a bit more for this part first."; return; }
        // Checkpoint: hide the draft and ask about it from memory.
        const checks = ownWorkChecks(ta.value, hw.plan[hw.part].title);
        ta.hidden = true; go.hidden = true;
        const sec = root.querySelector("#partCheck"); sec.hidden = false;
        const box = root.querySelector("#ck4");
        box.innerHTML = `<label>${esc(checks[0]?.q ?? "In one sentence, what did this part say?")}<textarea id="sum" rows="2"></textarea></label><div id="ck4mc"></div><button class="btn primary" id="ckDone">Check</button>`;
        let mcOk = !checks[1];
        if (checks[1]) mc(box.querySelector("#ck4mc"), checks[1], () => (mcOk = true));
        let aiNo = 0;
        box.querySelector("#ckDone").addEventListener("click", async (ev) => {
          const reply = box.querySelector("#sum").value;
          const offlineOk = explainMatches(reply, checks[0]?.expectTerms ?? []);
          if (!mcOk) { fb.textContent = "Answer the multiple-choice question too."; return; }
          ev.target.disabled = true;
          const j = await judge(ctx, { question: "In one sentence, what does your paragraph say?", reference: ta.value, answer: reply });
          ev.target.disabled = false;
          if (j && !j.ok && !(aiNo >= 1 && offlineOk)) { aiNo++; fb.textContent = j.feedback || "Not quite: what is your paragraph mainly about?"; return; }
          if (!j && !offlineOk) { fb.textContent = "Try again: mention what your paragraph is about (a key word from it)."; return; }
          if (j?.ok) toast(j.feedback || "Nice, that matches what you wrote.");
          hw.passed[`part${hw.part}`] = Date.now();
          if (hw.part + 1 < hw.plan.length) { hw.part++; save(); open(hw.id); }
          else next(hw);
        });
      });
    },
    (hw) => {
      const text = () => hw.draft.join("\n\n");
      wireViva(ctx, root, hw, save, () => open(hw.id));
      root.querySelector("#hearAll").addEventListener("click", () => ctx.speaker.say(text()));
      root.querySelector("#lt").addEventListener("click", (e) => ctx.busy(e.target, () => grammar(text())));
      root.querySelector("#edit")?.addEventListener("click", () => { hw.stage = 3; hw.part = 0; save(); open(hw.id); });
      root.querySelector("#copy").addEventListener("click", () => navigator.clipboard.writeText(text()).then(() => toast("Copied.")));
      root.querySelector("#finish")?.addEventListener("click", () => { hw.status = "done"; hw.passed.review = Date.now(); save(); ctx.confetti?.(); ctx.pages.plan?.completeHomework?.(hw.id); open(hw.id); });
      root.querySelector("#submit")?.addEventListener("click", (e) => ctx.busy(e.target, async () => {
        const integ = integrity(hw.process, text(), ctx.state.docs.find((d) => d.id === hw.docId)?.text ?? "");
        try { await ctx.pages.school.submit(hw.assignmentId, { answer: text(), stats: { integrity: integ, process: { ...hw.process, pastes: hw.process.pastes.length }, checkpoints: Object.keys(hw.passed).length, stages: STAGES.length, viva: hw.viva?.result ? { ...hw.viva.result, typed: hw.viva.typed, by: hw.viva.by, questions: hw.viva.questions, answers: hw.viva.answers } : null } }); } catch (er) { toast(er.message, 5000); return; }
        hw.status = "done"; save(); ctx.confetti?.(); ctx.pages.plan?.completeHomework?.(hw.id); toast("Sent to your teacher ✓"); open(hw.id);
      }));
    },
  ];

  async function grammar(text) {
    const out = root.querySelector("#ltOut");
    try {
      const r = await fetch("https://api.languagetool.org/v2/check", { method: "POST", body: new URLSearchParams({ text: text.slice(0, 18000), language: "auto" }) });
      const j = await r.json();
      const ms = (j.matches ?? []).slice(0, 25);
      out.innerHTML = ms.length ? `<ul class="lt">${ms.map((m) => `<li><mark>${esc(text.substr(m.offset, m.length))}</mark> ${esc(m.message)}${m.replacements?.length ? ` Try: <b>${esc(m.replacements.slice(0, 2).map((x) => x.value).join(" / "))}</b>` : ""}</li>`).join("")}</ul>` : `<p class="ok">No spelling or grammar problems found.</p>`;
    } catch { out.innerHTML = `<p class="muted">Couldn't reach the spelling checker. Your browser's own spellcheck (red underlines) still works.</p>`; }
  }

  return { onShow: () => { if (!root.querySelector(".hw")) home(); }, create, open: (id) => { ctx.showPage("write"); open(id); }, list: () => load() };
}
