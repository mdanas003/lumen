// "Talk it through": after writing, the student answers 2 spoken follow-up questions about their OWN answer.
// You can paste an essay, but it's hard to explain one you didn't write. Works with AI (tailored questions and
// a fair assessment) and without it (questions from their draft, assessed by key-word coverage).
import { splitSentences, keywords } from "./offline.js";
import { coverage } from "./coach.js";
import { dictate } from "./learn.js";

// Offline questions built from the student's own draft.
export function offlineQuestions(draft) {
  const sents = splitSentences(draft).filter((s) => { const n = s.split(/\s+/).length; return n >= 6 && n <= 30; });
  const pick = sents[Math.min(1, sents.length - 1)] ?? sents[0];
  const kw = keywords(draft, 8).find((k) => k.length > 5) ?? keywords(draft, 3)[0];
  const qs = [];
  if (pick) qs.push(`In your answer you wrote: "${pick.replace(/[.!?]$/, "")}". Why is that true? Explain it out loud.`);
  if (kw) qs.push(`You used the word "${kw}". What does it mean, and why does it matter for your answer?`);
  while (qs.length < 2) qs.push("What is the most important point in your answer, and how do you know it's right?");
  return qs.slice(0, 2);
}

// Offline assessment: do the spoken answers use the ideas from the draft, at a reasonable length?
export function offlineAssess(draft, answers) {
  const terms = keywords(draft, 10);
  const per = answers.map((a) => ({ words: a.split(/\s+/).filter(Boolean).length, used: coverage(a, terms).used.length }));
  const good = per.filter((p) => p.words >= 15 && p.used >= 2).length;
  const ok = per.filter((p) => p.words >= 8 && p.used >= 1).length;
  const level = good === answers.length ? "strong" : ok >= 1 ? "some" : "unclear";
  return {
    level,
    summary: level === "strong" ? "Explained both points clearly using ideas from their own answer." : level === "some" ? "Explained part of their answer; some replies were short or missed key ideas." : "Couldn't explain the answer in their own words yet.",
    praise: level === "unclear" ? "Thanks for trying, explaining out loud is hard!" : "Nice: you can explain your own work.",
    next: level === "strong" ? "Keep practising by explaining answers to a friend." : "Re-read your answer and practise saying the main point in one sentence.",
  };
}

export const LEVEL = { strong: "Explained it well ✓", some: "Partly explained", unclear: "Couldn't explain yet" };

export function vivaHTML(hw, esc) {
  const v = hw.viva;
  if (v?.result) {
    return `<section class="viva done ${v.result.level}"><h3>🎙️ Talk it through: ${LEVEL[v.result.level]}</h3>
      <p>${esc(v.result.praise)} ${esc(v.result.next)}</p><small class="muted">${v.typed ? "Some answers were typed instead of spoken. " : ""}Checked by ${esc(v.by ?? "Lumen")}.</small>
      <button class="btn small ghost" id="vivaRedo">Try again</button></section>`;
  }
  return `<section class="viva" id="viva"><h3>🎙️ Talk it through (about 1 minute)</h3>
    <p>Lumen asks you 2 questions about <b>your own answer</b>. Answer out loud, like explaining it to your teacher. ${hw.assignmentId ? "<b>Your teacher asks for this before you hand in.</b>" : "It's the best way to check you really understand it."}</p>
    <div id="vivaBody"><button class="btn primary" id="vivaStart">Start</button></div></section>`;
}

export function wireViva(ctx, root, hw, save, rerender) {
  const { esc } = ctx;
  root.querySelector("#vivaRedo")?.addEventListener("click", () => { hw.viva = null; save(); rerender(); });
  const start = root.querySelector("#vivaStart");
  if (!start) return;
  start.addEventListener("click", () => ctx.busy(start, async () => {
    const draft = hw.draft.join("\n\n");
    let questions = null, by = "Lumen (offline)";
    if (ctx.state.ai) {
      try { const r = await ctx.ai("viva_questions", { text: draft, question: hw.question }); if (Array.isArray(r?.questions) && r.questions.length >= 2) { questions = r.questions.slice(0, 2).map(String); by = r._by ?? "AI"; } } catch { /* offline questions */ }
    }
    questions ??= offlineQuestions(draft);
    const v = { questions, answers: ["", ""], typed: false, by };
    ask(v, 0);
  }));

  function ask(v, i) {
    const body = root.querySelector("#vivaBody");
    body.innerHTML = `<p class="viva-q"><b>Question ${i + 1} of 2:</b> ${esc(v.questions[i])}</p>
      <div class="row"><button class="btn" id="vivaHear">🔊 Hear it</button><button class="btn primary" id="vivaMic">🎙️ Answer out loud</button></div>
      <textarea id="vivaA" rows="3" placeholder="Your spoken answer appears here. No mic? You can type, but it's noted."></textarea>
      <p class="note" id="vivaFb" aria-live="polite"></p>
      <div class="row"><button class="btn primary" id="vivaNext">${i === 0 ? "Next question →" : "Finish"}</button></div>`;
    const ta = body.querySelector("#vivaA");
    ctx.speaker.say(v.questions[i]);
    body.querySelector("#vivaHear").addEventListener("click", () => ctx.speaker.say(v.questions[i]));
    dictate(body.querySelector("#vivaMic"), ta);
    if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) body.querySelector("#vivaFb").textContent = "Your browser can't listen, so type your answer instead.";
    ta.addEventListener("input", (e) => { if (!e.detail?.dictated) v.typed = true; });
    ta.addEventListener("paste", (e) => { e.preventDefault(); body.querySelector("#vivaFb").textContent = "Answer in your own words: pasting is turned off here."; });
    body.querySelector("#vivaNext").addEventListener("click", (e) => {
      const a = ta.value.trim();
      if (a.split(/\s+/).filter(Boolean).length < 4) { body.querySelector("#vivaFb").textContent = "Say a little more, at least a sentence."; return; }
      v.answers[i] = a;
      if (i === 0) return ask(v, 1);
      ctx.busy(e.target, async () => {
        const draft = hw.draft.join("\n\n");
        let result = null;
        if (ctx.state.ai) {
          try {
            const r = await ctx.ai("viva_assess", { text: draft, question: hw.question, spoken: v.questions.map((q, k) => ({ q, a: v.answers[k] })) });
            if (["strong", "some", "unclear"].includes(r?.level)) { result = { level: r.level, summary: String(r.summary ?? ""), praise: String(r.praise ?? ""), next: String(r.next ?? "") }; v.by = r._by ?? v.by; }
          } catch { /* offline assessment */ }
        }
        v.result = result ?? offlineAssess(draft, v.answers);
        if (!result) v.by = "Lumen (offline)";
        hw.viva = v; save(); ctx.progress.log("sessions");
        if (v.result.level === "strong") ctx.confetti?.();
        rerender();
      });
    });
  }
}
