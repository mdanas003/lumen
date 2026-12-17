# Devpost submission: Lumen

**Deadline: Dec 17, 11:45 PM PST = Dec 18, 1:15 PM IST.** Submit early; the form closes at that exact time.

## Checklist
- [ ] Register at ryzeapp.org/hackathon and copy your **Ryze submission ID**.
- [ ] Click **Join hackathon** on ryzehacks.devpost.com.
- [x] Deployed: https://lumen-woad-two.vercel.app
- [ ] Set `ANTHROPIC_API_KEY` on Vercel so judges see the AI features. Offline mode still works without it.
- [ ] Make the GitHub repo public (or add the judges), then paste the link.
- [ ] Record the demo video (script below) and upload it to YouTube (unlisted is fine).
- [ ] Add 3–5 screenshots: the welcome page, the dyslexia preset with the ruler, the simplified version with key points, a flashcard, the quiz result.
- [ ] Track: **Accessible Education**. Fill in the form fields below and paste your Ryze ID.

## Tagline (short description)
Read, hear and remember anything: an accessible study reader that adapts any reading to every student.

## Inspiration
About one in five students has a reading difficulty such as dyslexia, ADHD or low vision, and millions more study in a second language. Their homework still arrives as dense PDFs and photocopied worksheets. The tools that help are scattered across different apps, often paid, and usually need a fast laptop and an account. We wanted one free, simple place where any reading becomes readable.

## What it does
Paste text, open a PDF, or snap a photo of a worksheet, and Lumen turns it into a reading that fits you:
- **Comfort reader:** dyslexia-friendly fonts, spacing, page colours, colour overlays, a reading ruler, bold word starts and syllable breaks, with one-tap presets for Dyslexia, Low vision and ADHD focus.
- **Read aloud:** each word lights up as it's spoken. Click any word to start there.
- **Simplify:** rewrite the reading for age 8, 12, 16 or expert, translate it into 12 languages, and get the key points.
- **Word help:** double-click a word for a simple meaning in context, its pronunciation and an example.
- **Remember it:** flashcards with spaced repetition and a quick quiz.
- **Ask:** select a confusing sentence and ask about it.
- **Focus timer:** Pomodoro sessions with gentle break ideas.

Every feature also works **offline, with no account and no AI**, so Lumen still helps on a cheap school Chromebook with bad Wi-Fi.

## How we built it
Lumen is plain HTML, CSS and JavaScript modules with no build step, so it loads fast on low-end devices. Read-aloud uses the Web Speech API, matching word-boundary events to the words on screen, with a timing fallback for voices that don't send them. PDFs open with pdf.js. The library and flashcard progress live in localStorage, and a service worker makes it installable and usable offline.

The AI features run through one serverless function that calls Claude (Anthropic) for rewriting, translation, definitions in context, flashcards with believable wrong answers, explanations, and reading text from photos. It has input-size limits, a rate limit, and a prompt that treats the student's reading as data rather than instructions. The offline engine (plain-word swaps, splitting long sentences at natural joins, extractive key points, definition and fill-in-the-gap flashcards, Flesch-Kincaid grade level, and Leitner spaced repetition) is pure JavaScript with unit tests.

## Challenges we ran into
- Keeping the highlighted word in sync with speech across browsers: some voices never send word-boundary events, so we added a timing estimate that takes over automatically.
- Browsers cut off long utterances, so Lumen speaks one paragraph at a time and keeps the word index continuous.
- Making the offline flashcards genuinely useful without AI: we detect definition sentences ("X is ...") and use frequency-ranked key terms for fill-in-the-gap cards and distractors.

## Accomplishments that we're proud of
- A full reading toolkit that works with zero setup: no sign-up, no key, no install.
- Real accessibility work: keyboard shortcuts, visible focus, screen-reader labels, reduced-motion support, and right-to-left layout for Arabic and Urdu.

## What we learned
Accessibility is many small details (line width, letter spacing, a ruler, a slower voice) that add up to a big difference for the reader. Designing for the hardest case (no internet, no AI) made the whole app simpler and faster for everyone.

## What's next for Lumen
- Teacher mode: share a reading as a link with the flashcards already made.
- Progress insights: streaks, words read, cards mastered.
- On-device AI models, so smart rewriting works offline too.

## Built with
javascript, html5, css3, web-speech-api, pdf.js, claude, anthropic-api, vercel, service-worker, localstorage

---

## Demo video script (about 2.5 minutes)
Record the screen at 1440×900 in Chrome with sound on.

1. **0:00 Hook (15 s).** "One in five students struggles to read their homework. This is the kind of text they get." Show the photosynthesis sample. Point at "Grade 14 reading level".
2. **0:15 Comfort (30 s).** Open Comfort, then tap the **Dyslexia** preset: font, spacing, cream page, syllables. Turn on the **reading ruler** and move it. Tap **Low vision**, then back to **Dyslexia**.
3. **0:45 Read aloud (25 s).** Press Space: words light up. Click a word further down to jump there. Slow the speed.
4. **1:10 Simplify (30 s).** Choose Age 12, then Simplify. Show the rewritten text and key points. Switch the language to Spanish and simplify again. Toggle Original/Simplified.
5. **1:40 Word help (10 s).** Double-click "chlorophyll" to show its meaning and pronunciation.
6. **1:50 Remember (30 s).** Study tab: Make flashcards, flip one, grade it, then take the quiz with the 1–4 keys and finish with confetti. Show the mastery ring.
7. **2:20 Close (15 s).** Add reading, then snap a photo of a worksheet. Turn off Wi-Fi: it still works. "Lumen: read, hear and remember anything. Free, private, and made for every student."
