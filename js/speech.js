// Read-aloud with word highlighting, built on the browser's Web Speech API (free, works offline with local voices).
// Speaks one paragraph per utterance (long utterances get cut off in some browsers).
// Uses word-boundary events when the voice sends them, and a timing estimate when it doesn't.
export class Speaker {
  constructor({ onWord, onState, onEnd, onError }) {
    this.synth = globalThis.speechSynthesis;
    this.supported = Boolean(this.synth && globalThis.SpeechSynthesisUtterance);
    Object.assign(this, { onWord, onState, onEnd, onError });
    this.speaking = false;
    this.paused = false;
    this.session = 0;
  }

  voices() {
    return this.supported ? this.synth.getVoices() : [];
  }

  onVoices(fn) {
    if (this.supported) this.synth.addEventListener?.("voiceschanged", fn);
  }

  pickVoice(voiceURI, lang) {
    const all = this.voices();
    if (voiceURI) {
      const v = all.find((x) => x.voiceURI === voiceURI);
      if (v && (lang === "en" ? v.lang.startsWith("en") : v.lang.startsWith(lang))) return v;
    }
    const same = all.filter((v) => v.lang.toLowerCase().startsWith(lang));
    return same.find((v) => /natural|neural|online/i.test(v.name)) ?? same.find((v) => v.localService) ?? same[0] ?? null;
  }

  // paras: [{ text, words: [{ start, end, i }] }], startWord: global word index
  speak(paras, startWord = 0, { rate = 1, voiceURI = "", lang = "en" } = {}) {
    if (!this.supported) return;
    this.stop(false);
    const session = ++this.session;
    const voice = this.pickVoice(voiceURI, lang);
    let pi = paras.findIndex((p) => p.words.some((w) => w.i >= startWord));
    if (pi < 0) pi = 0;
    this.setState(true);

    const next = () => {
      if (session !== this.session) return;
      if (pi >= paras.length) { this.finish(); return; }
      const para = paras[pi++];
      const first = para.words.find((w) => w.i >= startWord) ?? para.words[0];
      if (!first) { next(); return; }
      const base = first.start;
      const text = para.text.slice(base);
      const words = para.words.filter((w) => w.start >= base);
      const u = new SpeechSynthesisUtterance(text);
      u.rate = rate;
      u.lang = voice?.lang ?? lang;
      if (voice) u.voice = voice;
      let gotBoundary = false;
      let estTimer = null;
      let estIndex = 0;
      const show = (k) => { if (words[k] && session === this.session) this.onWord?.(words[k].i); };
      u.onboundary = (e) => {
        if (e.name && e.name !== "word") return;
        gotBoundary = true;
        clearInterval(estTimer);
        const at = e.charIndex + base;
        let k = words.findIndex((w) => w.end > at);
        if (k < 0) k = words.length - 1;
        show(k);
      };
      u.onstart = () => {
        show(0);
        // Fallback for voices without boundary events: about 2.6 words a second at 1x.
        setTimeout(() => {
          if (gotBoundary || session !== this.session) return;
          estIndex = 1;
          estTimer = setInterval(() => {
            if (this.paused) return;
            if (estIndex >= words.length) { clearInterval(estTimer); return; }
            show(estIndex++);
          }, 385 / rate);
        }, 400);
      };
      u.onend = () => { clearInterval(estTimer); startWord = 0; next(); };
      u.onerror = (e) => {
        clearInterval(estTimer);
        if (e.error === "interrupted" || e.error === "canceled") return;
        if (e.error === "not-allowed" || e.error === "synthesis-unavailable" || e.error === "voice-unavailable") {
          this.session++;
          this.finish();
          this.onError?.(e.error);
          return;
        }
        next();
      };
      this.synth.speak(u);
    };
    next();
  }

  // Speak a short string with no highlighting (word help, flashcards).
  say(text, { rate = 0.9 } = {}) {
    if (!this.supported || !text) return;
    if (this.speaking) this.stop();
    this.synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = rate;
    const v = this.pickVoice(localStorage.getItem("lumen.voice"), "en");
    if (v) u.voice = v;
    this.synth.speak(u);
  }

  pause() {
    if (!this.speaking) return;
    this.synth.pause();
    this.paused = true;
    this.speaking = false;
    this.onState?.(false);
  }

  resume() {
    this.synth.resume();
    this.paused = false;
    this.setState(true);
  }

  stop(notify = true) {
    this.session++;
    if (this.supported) this.synth.cancel();
    this.paused = false;
    if (this.speaking || notify) {
      this.speaking = false;
      this.onState?.(false);
      if (notify) this.onEnd?.();
    }
  }

  finish() {
    this.speaking = false;
    this.paused = false;
    this.onState?.(false);
    this.onEnd?.();
  }

  setState(on) {
    this.speaking = on;
    this.onState?.(on);
  }
}
