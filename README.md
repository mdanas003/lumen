# Lumen: read, hear and remember anything

**Lumen turns any reading (pasted text, a PDF, or a photo of a worksheet) into something every student can read, hear and remember.**

**Live demo: https://lumen-woad-two.vercel.app**

Built for **Ryze Hacks 2026**. Track: **Accessible Education**. It also fits AI in Education and Wellbeing & Productivity.

## The problem
About 1 in 5 students has a reading difficulty such as dyslexia, ADHD or low vision, and millions more learn in a second language. School material still arrives as dense PDFs and worksheets. The tools that help (screen readers, special fonts, tutors) are scattered, expensive, or need an account and a fast laptop.

## What Lumen does
| | Feature | How |
|---|---|---|
| 📖 | **Comfort reader** | Dyslexia-friendly fonts (Lexend, Atkinson Hyperlegible, OpenDyslexic), text size, letter, word and line spacing, line width, page colours (cream, dark, high contrast), colour overlays, a reading ruler, bold word starts, and syllable breaks for long words. One-tap presets for **Dyslexia**, **Low vision** and **ADHD focus**. |
| 🔊 | **Read aloud** | Text-to-speech that highlights each word as it's spoken and scrolls along. Click any word to start there. Speed and voice controls. |
| ✨ | **Simplify** | Rewrites the reading for **age 8, 12, 16 or expert**, can **translate** it into 12 languages, and lists the key points. |
| 🔎 | **Word help** | Double-click any word for a kid-friendly meaning in context, its pronunciation, and an example. |
| 🧠 | **Remember it** | Generates flashcards, schedules them with **spaced repetition** (Leitner boxes), and runs a quick multiple-choice quiz. |
| 💬 | **Ask** | Select a confusing sentence and ask a question about it. |
| ⏱️ | **Focus timer** | 25/5 Pomodoro with gentle break ideas (stretch, water, rest your eyes). |
| 📷 | **Snap a photo** | AI reads the text from a photo of a book page or worksheet. |

### Works with no AI, no account, and no internet
AI makes Lumen smarter, but every feature also has an **offline version**: plainer-word swaps and sentence splitting, extractive key points, flashcards from definition sentences and fill-in-the-gap questions, and a free dictionary. Your library stays in your browser. Lumen is an installable web app with no build step, so it loads fast on cheap Chromebooks and phones.

## Accessibility details
- Keyboard: `Space` reads aloud or pauses, `Alt+C` opens comfort settings, `↑`/`↓` move the reading ruler, and `1`–`4` answer quiz questions.
- Skip link, visible focus rings, ARIA labels, `prefers-reduced-motion` respected, right-to-left layout for Arabic and Urdu translations.
- The grade level of each reading is shown (Flesch-Kincaid), so students and teachers can see how hard it is.

## How it's built
- **Front end:** plain HTML, CSS and JavaScript modules. Web Speech API for read-aloud, pdf.js for PDFs, localStorage for the library, and a service worker for offline use.
- **AI:** one serverless function, `api/ai.js`, calling **Claude** (Anthropic) for rewriting, translation, definitions, flashcards, explanations and photo transcription. It has input-size limits, a per-IP rate limit, and a prompt that treats the reading as data rather than instructions.
- **Offline engine:** `js/offline.js` and `js/srs.js` are pure functions with unit tests (`npm test`).

## Run it
```bash
npm install
npm run dev        # http://localhost:5173 (offline mode)
npm test
```
To switch AI on, set `ANTHROPIC_API_KEY` before starting (locally, or in Vercel's environment variables), then deploy with `vercel`.

## What's next
- Teacher mode: share a reading as a link with cards already made.
- Reading-progress insights for students: streaks, words read, cards mastered.
- On-device AI models, so smart rewriting works offline too.
