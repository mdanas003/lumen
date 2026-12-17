# Lumen: read, hear and remember anything

**Lumen turns any reading (pasted text, a PDF, or a photo of a worksheet) into something every student can read, hear and remember.**

**Live demo: https://lumen-woad-two.vercel.app** · See the school side in one click: https://lumen-woad-two.vercel.app/#demo (sets up a sample class on your device)

Built for **Ryze Hacks 2026**. Track: **Accessible Education**. It also fits AI in Education and Wellbeing & Productivity.

## The problem
About 1 in 5 students has a reading difficulty such as dyslexia, ADHD or low vision, and millions more learn in a second language. School material still arrives as dense PDFs and worksheets. The tools that help (screen readers, special fonts, tutors) are scattered, expensive, or need an account and a fast laptop.

## What Lumen does
### Read it your way
| | Feature | How |
|---|---|---|
| ✨ | **Find my reading style** | A one-minute setup that shows the same text in different fonts, spacing and colours, asks which is easier, checks your reading speed, then sets everything up for you. |
| 📖 | **Comfort reader** | Dyslexia-friendly fonts (Lexend, Atkinson Hyperlegible, OpenDyslexic), spacing, line width, page colours, colour overlays, a reading ruler, bold word starts, and syllable breaks. Presets for **Dyslexia**, **Low vision** and **ADHD focus**. |
| 🔊 | **Read aloud** | Text-to-speech that highlights each word as it's spoken. Click any word to start there. |
| 🪄 | **Simplify** | Rewrites the reading for **age 8, 12, 16 or expert**, **translates** it into 12 languages, and lists the key points. |
| 🔎 | **Word help** | Double-click any word for a simple meaning in context and its pronunciation. |

### Practise and remember
| | Feature | How |
|---|---|---|
| 🎙️ | **Read-along coach** | The student reads aloud and Lumen **listens**: words read turn green, skipped words get underlined, and the report shows **words per minute**, accuracy, progress over time, and words to practise. Teachers measure reading fluency this way, but it normally needs an adult listening one-to-one. |
| 🧠 | **Flashcards and quiz** | Cards with **spaced repetition** (Leitner boxes) and a multiple-choice quiz. |
| 💬 | **Ask** | Select a confusing sentence and ask about it. |
| 🔗 | **Teacher share links** | Share a reading and its flashcards as one link. The content travels inside the link, so there's no server and no account. |

### Learn and do homework yourself
| | Feature | How |
|---|---|---|
| 🔭 | **Learn any topic, free** | Search anything: Lumen finds an easy article (Simple English Wikipedia first, no key, no cost) and runs a **learning journey**: what do you already know → read part by part with a checkpoint after each → explain it back in your own words → recap and flashcards. |
| ✍️ | **Homework coach** | Paste the homework question. Lumen decodes it ("Evaluate" = weigh both sides and judge), suggests a shape and length, then walks the student through **five stages (understand → ideas → plan → write → review)**, each ending with a checkpoint about that stage. At each writing checkpoint the draft is hidden and the student explains it from memory. Dictation, read-back, and free spelling and grammar checks. **It never writes the answer.** |
| 🎙️ | **Talk it through** | After writing, the student answers 2 spoken questions about **their own answer**, and the teacher sees how well they explained it. You can paste an essay, but it's hard to defend one you didn't write. |
| 🧾 | **Writing record** | Typed vs pasted, time spent, text copied from the source, checkpoints passed. Shown to the student and sent to the teacher with the answer. Teachers can turn pasting off. |
| 🗓️ | **Homework planner** | Add homework or a test with a due date: Lumen splits it into small daily steps, with catch-up for missed days and a focus button on every step. |
| 💡 | **Tutor: every AI in one chat** | Claude, ChatGPT, Gemini, Llama, Mistral, DeepSeek, OpenRouter and on-device AI behind one chat, tried in priority order with automatic fallback when one hits a limit. Prompts are tuned for each model family. Or open a tuned prompt in your own Claude, ChatGPT or Gemini subscription. Free Wikipedia answers when no AI is connected. See [docs/AI-PROVIDERS.md](docs/AI-PROVIDERS.md). |
| 🏫 | **Class (for schools)** | A teacher creates a class and shares a code. They set homework or classwork with a question, a reading and flashcards, and see each student's status, work record, reading fluency and answer, and send feedback. No emails or passwords; students give only a first name. |

### Stay focused and well
| | Feature | How |
|---|---|---|
| 🧘 | **Focus sessions with a check-in** | "How are you feeling?" before each session. Stressed students get a shorter session and a guided breathing exercise first. |
| 🛡️ | **Focus Shield** (Chrome/Edge extension) | During a session, distracting sites (YouTube, Instagram, TikTok...) show a calm "this can wait" page with the time left. **Strict mode** allows only Lumen and your study tools. A 5-minute pause takes a 15-second wait, which breaks the habit loop without locking anyone out. |
| 🧰 | **Study Hub** | Learning tools (Khan Academy, Desmos, PhET, Duolingo...) one click away and always allowed during focus. Edit the tools and the block list. |
| 📈 | **Progress** | Learning streak, focus minutes per day, cards mastered, reading-fluency trend and mood history, with a gentle nudge to talk to someone if stress keeps showing up. |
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
- **Class server:** `api/school.js` (Vercel function) with Neon Postgres. Teacher keys and student tokens are stored only as SHA-256 hashes.
- **Homework engine:** `js/coach.js` (question decoder, checkpoints, copy and paste detection) and the planner scheduler, unit tested.
- **Offline engine:** `js/offline.js`, `js/srs.js` and the read-along matcher `js/align.js` are pure functions with unit tests (`npm test`).
- **Read-along:** the Web Speech recognition API plus a forgiving word aligner (fuzzy matching, skip detection, and re-syncing after long skips).

## Run it
```bash
npm install
npm run dev        # http://localhost:5173 (offline mode)
npm test
```
To switch AI on, set `ANTHROPIC_API_KEY` before starting (locally, or in Vercel's environment variables), then deploy with `vercel`.

## Turning AI on (free)
Set any of these on Vercel (`vercel env add NAME production`), then redeploy. The server tries them in this order:
- `ANTHROPIC_API_KEY`: Claude (best quality, paid)
- `GROQ_API_KEY`: Llama on Groq (free tier, recommended for zero cost)
- `GEMINI_API_KEY`: Gemini (free tier)

## Focus Shield extension
The source is in `extension/` and a zip is published at `/downloads/lumen-focus-shield.zip`, with install steps at `/shield.html`. It's a Manifest V3 extension using `declarativeNetRequest`. It only accepts commands from Lumen's own pages, and its rules switch off by themselves when the session ends.

## What's next
- Publish Focus Shield to the Chrome Web Store, and build an Android app that blocks distracting **apps**, not just sites.
- A teacher dashboard: class read-along fluency over time (opt-in).
- On-device AI models, so smart rewriting works offline too.
