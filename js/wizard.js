// "Find my reading style": a one-minute setup that picks font, spacing, colours, helpers and voice speed
// by showing the same text a few ways and asking which is easier, plus a short silent-reading speed check.
const SAMPLE = "The octopus has three hearts and blue blood. It can change colour in less than a second to hide from danger.";
const SPEED_TEXT = `Honeybees talk to each other by dancing. When a bee finds a field of flowers, it flies back to the hive and performs a waggle dance. The direction of the dance shows the other bees which way to fly, using the sun as a guide. The length of the waggle tells them how far away the flowers are. A longer dance means the food is further away. Scientists spent years watching hives through glass walls to decode this secret language. Today, people who keep bees use what we learned to help protect them, because bees pollinate many of the fruits and vegetables we eat every day.`;

const FONTS = {
  lexend: ['"Lexend", sans-serif', "Lexend"],
  dyslexic: ['"OpenDyslexic", sans-serif', "OpenDyslexic"],
  atkinson: ['"Atkinson Hyperlegible", sans-serif', "Atkinson Hyperlegible"],
  serif: ['Georgia, serif', "Classic serif"],
};
const SPACING = {
  compact: { lineHeight: 1.6, letter: 0, wordSp: 0.05, label: "Compact" },
  relaxed: { lineHeight: 1.95, letter: 0.03, wordSp: 0.15, label: "Relaxed" },
  extra: { lineHeight: 2.3, letter: 0.07, wordSp: 0.3, label: "Extra space" },
};
const THEMES = {
  light: { bg: "#fffdf9", ink: "#1d2733", label: "Light" },
  cream: { bg: "#fbf1dc", ink: "#2a2418", label: "Cream" },
  dark: { bg: "#1b232c", ink: "#e9e4da", label: "Dark" },
  contrast: { bg: "#000", ink: "#fff", label: "High contrast" },
};
const QUESTIONS = [
  { id: "jumble", q: "Do letters or words sometimes seem to swap, blur or move?", yes: { syll: true } },
  { id: "place", q: "Do you often lose your place or skip lines?", yes: { ruler: true } },
  { id: "focus", q: "Is it hard to keep your focus on long paragraphs?", yes: { bionic: true, measure: 54 } },
  { id: "small", q: "Is normal-size text hard to see?", yes: { size: 26 } },
];

export function speedToRate(wpm) {
  if (wpm < 90) return 0.7;
  if (wpm < 130) return 0.8;
  if (wpm < 180) return 0.9;
  if (wpm < 240) return 1.0;
  return 1.15;
}

export function initWizard(ctx) {
  const { $, $$, esc, toast } = ctx;
  const open = () => run();
  document.addEventListener("click", (e) => { if (e.target.closest("[data-wizard]")) { e.preventDefault(); open(); } });

  function run() {
    const pick = { font: "lexend", spacing: "relaxed", theme: "light", answers: {}, wpm: null };
    ctx.openStudy("Find my reading style");
    const stage = ctx.stage();
    const progress = $("#studyProgress");
    let step = 0;
    const steps = [intro, fontRound(["lexend", "dyslexic"]), fontRoundWinner("atkinson"), fontRoundWinner("serif"), spacing, colours, questions, speed, summary];

    const next = () => { step++; render(); };
    function render() {
      progress.textContent = step > 0 && step < steps.length - 1 ? `Step ${step} of ${steps.length - 2}` : "";
      steps[step]();
    }

    function intro() {
      stage.innerHTML = `<div class="wiz">
        <p class="wiz-lead">Everyone reads differently. In about a minute, Lumen will find the font, spacing and colours that are easiest <b>for you</b>.</p>
        <p class="muted">There are no wrong answers. Just pick what feels easier on your eyes.</p>
        <button class="btn primary" id="wzGo">Let's start</button></div>`;
      $("#wzGo", stage).addEventListener("click", next);
    }

    function choice(title, options, onPick) {
      stage.innerHTML = `<div class="wiz"><p class="wiz-q">${title}</p><div class="wiz-opts">${options.map((o, i) => `<button class="wiz-card" data-i="${i}" style="${o.style}"><span class="wiz-tag">${esc(o.label)}</span><span class="wiz-text">${esc(o.text ?? SAMPLE)}</span></button>`).join("")}</div></div>`;
      $$(".wiz-card", stage).forEach((b) => b.addEventListener("click", () => { onPick(options[Number(b.dataset.i)].value); next(); }));
    }
    const fontStyle = (f) => `font-family:${FONTS[f][0]};font-size:20px;line-height:1.8`;

    function fontRound(pair) {
      return () => choice("Which is easier to read?", pair.map((f) => ({ value: f, label: FONTS[f][1], style: fontStyle(f) })), (f) => (pick.font = f));
    }
    function fontRoundWinner(challenger) {
      return () => choice("And now, which is easier?", [pick.font, challenger].map((f) => ({ value: f, label: FONTS[f][1], style: fontStyle(f) })), (f) => (pick.font = f));
    }
    function spacing() {
      choice("Which spacing feels most comfortable?", Object.entries(SPACING).map(([k, v]) => ({
        value: k, label: v.label, style: `${fontStyle(pick.font)};line-height:${v.lineHeight};letter-spacing:${v.letter}em;word-spacing:${v.wordSp}em`,
      })), (k) => (pick.spacing = k));
    }
    function colours() {
      const sp = SPACING[pick.spacing];
      choice("Which page colour is kindest to your eyes?", Object.entries(THEMES).map(([k, v]) => ({
        value: k, label: v.label, style: `${fontStyle(pick.font)};line-height:${sp.lineHeight};letter-spacing:${sp.letter}em;word-spacing:${sp.wordSp}em;background:${v.bg};color:${v.ink}`,
      })), (k) => (pick.theme = k));
    }
    function questions() {
      stage.innerHTML = `<div class="wiz"><p class="wiz-q">A few quick questions</p>
        ${QUESTIONS.map((q) => `<div class="yn"><span>${esc(q.q)}</span><div><button class="chip" data-q="${q.id}" data-v="1">Yes</button><button class="chip" data-q="${q.id}" data-v="0">No</button></div></div>`).join("")}
        <button class="btn primary" id="wzNext">Next</button></div>`;
      $$("[data-q]", stage).forEach((b) => b.addEventListener("click", () => {
        pick.answers[b.dataset.q] = b.dataset.v === "1";
        $$(`[data-q="${b.dataset.q}"]`, stage).forEach((x) => x.classList.toggle("on", x === b));
      }));
      $("#wzNext", stage).addEventListener("click", next);
    }
    function speed() {
      const sp = SPACING[pick.spacing];
      stage.innerHTML = `<div class="wiz"><p class="wiz-q">Last step: a reading-speed check</p>
        <p class="muted">Press start, read the passage in your head at your normal pace, then press done. It's not a test!</p>
        <div class="wiz-speed" id="speedText" style="${fontStyle(pick.font)};line-height:${sp.lineHeight};letter-spacing:${sp.letter}em;word-spacing:${sp.wordSp}em" hidden>${esc(SPEED_TEXT)}</div>
        <div class="modal-actions"><button class="btn" id="wzSkip">Skip</button><button class="btn primary" id="wzTime">Start reading</button></div></div>`;
      let t0 = 0;
      $("#wzSkip", stage).addEventListener("click", next);
      $("#wzTime", stage).addEventListener("click", (e) => {
        if (!t0) {
          t0 = performance.now();
          $("#speedText", stage).hidden = false;
          e.target.textContent = "Done";
          return;
        }
        const secs = (performance.now() - t0) / 1000;
        const words = SPEED_TEXT.split(/\s+/).length;
        pick.wpm = Math.round(words / (secs / 60));
        if (secs < 6) pick.wpm = null; // pressed too fast to be real
        next();
      });
    }
    function summary() {
      const sp = SPACING[pick.spacing];
      const extra = Object.assign({}, ...QUESTIONS.filter((q) => pick.answers[q.id]).map((q) => q.yes));
      const comfort = {
        font: pick.font, lineHeight: sp.lineHeight, letter: sp.letter, wordSp: sp.wordSp, theme: pick.theme, overlay: "none",
        size: extra.size ?? 21, measure: extra.measure ?? 62, ruler: Boolean(extra.ruler), bionic: Boolean(extra.bionic), syll: Boolean(extra.syll),
      };
      const rate = pick.wpm ? speedToRate(pick.wpm) : null;
      const items = [
        `<b>${FONTS[pick.font][1]}</b> font`, `<b>${sp.label.toLowerCase()}</b> spacing`, `<b>${THEMES[pick.theme].label.toLowerCase()}</b> page`,
        comfort.size > 21 ? "<b>bigger text</b>" : "", comfort.ruler ? "a <b>reading ruler</b> to keep your place" : "", comfort.syll ? "<b>syllable breaks</b> on long words" : "", comfort.bionic ? "<b>bold word starts</b> and shorter lines to guide your eyes" : "",
        rate ? `read-aloud at <b>${rate.toFixed(1)}x</b> speed to match your pace` : "",
      ].filter(Boolean);
      stage.innerHTML = `<div class="wiz"><p class="wiz-q">Your reading style</p>
        ${pick.wpm ? `<div class="ra-stats one"><div><b>${pick.wpm}</b><span>words per minute, silent reading</span></div></div>` : ""}
        <ul class="wiz-list">${items.map((i) => `<li>${i}</li>`).join("")}</ul>
        <p class="muted">You can fine-tune anything later in <b>Comfort</b>.</p>
        <div class="modal-actions"><button class="btn" id="wzAgain">Start over</button><button class="btn primary" id="wzApply">Use my style</button></div></div>`;
      $("#wzAgain", stage).addEventListener("click", () => { step = 0; render(); });
      $("#wzApply", stage).addEventListener("click", () => {
        ctx.applyComfort(comfort);
        if (rate) ctx.setRate(rate);
        localStorage.setItem("lumen.profile", JSON.stringify({ ...pick, comfort, rate, t: Date.now() }));
        ctx.closeStudy();
        toast("Your reading style is on. Open any reading to see it.");
      });
    }
    render();
  }
  return { open };
}
