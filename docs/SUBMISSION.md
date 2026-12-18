# Devpost submission: Lumen

**Deadline: Dec 17, 11:45 PM PST = Dec 18, 1:15 PM IST.** Submit early; the form closes at that exact time.

## Checklist
- [ ] Register at ryzeapp.org/hackathon and copy your **Ryze submission ID**.
- [ ] Click **Join hackathon** on ryzehacks.devpost.com.
- [x] Deployed: https://lumen-woad-two.vercel.app
- [ ] Set `ANTHROPIC_API_KEY` on Vercel so judges see the AI features. Offline mode still works without it.
- [x] Repo is public: https://github.com/mdanas003/lumen (paste this link in Devpost).
- [ ] Install Focus Shield in your own Chrome (https://lumen-woad-two.vercel.app/shield.html) for the video.
- [ ] Record the demo video (stepwise script: `docs/DEMO-SCRIPT.md`; full setup: `docs/DEMO-GUIDE.md`) and upload it to YouTube (unlisted is fine).
- [ ] Screenshots: the reading-style wizard, the dyslexia reader with the ruler, read-along with green and underlined words plus its results, the Focus Shield block page, and the progress dashboard.
- [ ] Track: **Accessible Education**. Fill in the form fields below and paste your Ryze ID.

## Tagline (short description)
Read it your way, learn it yourself: a free study companion that adapts every reading to the student and makes sure the homework is really theirs.

## Inspiration
About one in five students has a reading difficulty such as dyslexia, ADHD or low vision, and millions more study in a second language. They get the same dense PDFs as everyone else, then try to study on the same device that holds YouTube, Instagram and TikTok. The tools that help are scattered across paid apps, and the most powerful one, an adult listening to you read aloud and helping with the words you stumble on, is something most students rarely get. We wanted to put all of it in one free place.

## What it does
**Read it your way.** Paste text, open a PDF or snap a photo of a worksheet. A one-minute **"Find my reading style"** setup shows the same text in different fonts, spacing and colours, asks which is easier, checks your reading speed, and sets everything up for you: dyslexia-friendly fonts, spacing, page colours, overlays, a reading ruler and syllable breaks. Lumen can **read aloud** with each word highlighted, **simplify** the text for age 8, 12 or 16, **translate** it into 12 languages, and explain any word you double-click.

**Practise reading aloud with a coach.** Press **Read along** and read to Lumen. It listens and follows: words you read turn green, skipped words get underlined, and you get your **words per minute**, accuracy, a chart of your progress, and the exact words to practise (which become flashcards in one tap). Teachers measure reading fluency this way, but it normally needs an adult listening one-to-one.

**Learn anything, for free.** Type any topic: Lumen finds an easy article (Simple English Wikipedia, no account, no cost) and runs a **learning journey**: what do you already know → read it part by part, with a checkpoint after each → explain it back in your own words → recap and flashcards.

**Do your homework yourself, with a coach.** Paste a homework question. Lumen decodes it ("Evaluate" means weigh both sides and decide), suggests a shape and length, then takes the student through **five stages: understand, ideas, plan, write, review**. Each stage ends with a checkpoint about that stage, and while writing, the draft is hidden at each checkpoint so the student explains it from memory. It never writes the answer. Before handing in, the student **talks it through**: Lumen asks two spoken questions about their own answer and they reply out loud, because you can paste an essay but you can't defend one you didn't write. With AI on, checkpoints are judged for understanding, not just word matches. A **writing record** (typed vs pasted, time spent, text copied from the source, checkpoints passed) goes to the teacher with the work, and teachers can turn pasting off. The **planner** splits homework and tests into small daily steps.

**A tutor that uses every AI.** One chat screen for Claude, ChatGPT, Gemini, Llama, Mistral, DeepSeek and on-device AI, tried in priority order and falling back automatically when one hits its limit, with prompts tuned for each model family. It teaches step by step and gives hints, not homework answers. Students can also open a tuned prompt in their own Claude, ChatGPT or Gemini subscription. With no AI at all, it answers from Wikipedia, so it costs us nothing.

**Built for schools.** A teacher creates a class and shares a code: no emails or passwords, and students give only a first name. Teachers set homework or classwork with a question, a reading and flashcards, then see each student's status, work record, reading fluency and answer, and send feedback.

**Remember it.** Flashcards with spaced repetition, a quick quiz, and an Ask box for confusing sentences. Teachers can **share a reading and its flashcards as one link**, with no accounts and no server.

**Stay focused and well.** Every focus session starts with "How are you feeling?". Stressed students get a shorter session and a guided breathing exercise first. The **Lumen Focus Shield** browser extension blocks distracting sites only during the session, showing a calm "this can wait" page with the time left. **Strict mode** allows only Lumen and the student's study tools. Need a break? A 15-second wait unlocks a 5-minute pause: enough friction to break the habit, without locking anyone out. The **Study Hub** keeps learning tools one click away, and **Progress** shows your streak, focus minutes, cards mastered, fluency trend and mood history.

Everything except the AI rewriting works **offline, with no account**, so Lumen still helps on a cheap Chromebook with bad Wi-Fi.

## How we built it
- **Homework coach and checkpoints:** a pure-JavaScript engine (`coach.js`, unit tested) for decoding questions, generating stage checkpoints, detecting copying from the source with 6-word overlap, and tracking typed vs pasted text.
- **Tutor:** browser-direct calls to each provider (keys never touch our server), automatic fallback on rate limits, refusals and timeouts, and per-family prompt formats (XML for Claude, sectioned Markdown for GPT, task-first for Gemini, numbered rules plus an example for small open models). It detects the newest model from each provider's model list.
- **Classes:** a Vercel serverless function on Neon Postgres. Teacher keys and student tokens are stored only as SHA-256 hashes.
- **Web app:** plain HTML, CSS and JavaScript modules with no build step, so it's fast on low-end devices. It's an installable web app with a service worker for offline use, and the library, progress and settings live in localStorage.
- **Read-along coach:** the Web Speech recognition API plus our own forgiving word aligner. It matches spoken words to the text with fuzzy matching (recognizers mishear plurals and long words), marks skips, ignores filler words, and re-syncs after a skipped line by matching two words in a row. The aligner is unit tested.
- **Read aloud:** Web Speech synthesis, one paragraph at a time, matching word-boundary events to on-screen words, with a timing fallback for voices that don't send them.
- **Focus Shield:** a Manifest V3 extension using `declarativeNetRequest` redirect rules that switch on for exactly the session length (with `chrome.alarms` to end them). It only accepts commands from Lumen's own pages, through a content-script bridge, and handles messages one at a time so a start and a stop can never interleave. We tested it end to end in a headless browser: blocked during focus, study tools allowed, strict mode, and unblocked afterwards.
- **Share links:** the reading and its cards are compressed with the browser's `CompressionStream` (deflate) into the URL fragment, which never reaches a server. A full lesson with 8 flashcards fits in about 1,300 characters.
- **AI:** one serverless function with a provider chain: Claude (Anthropic) first, then Groq's free Llama tier, then Gemini, falling back automatically on limits or outages. It handles rewriting, translation, definitions in context, flashcards with believable wrong answers, explanations, photo transcription, the spoken talk-it-through questions and their assessment, and judging checkpoint answers. It has size limits, a rate limit, and prompts that treat the reading and the student's answer as data rather than instructions. Every AI feature has an offline fallback.
- **Offline engine:** plain-word swaps, splitting long sentences at natural joins, extractive key points, definition and fill-in-the-gap flashcards, Flesch-Kincaid grade level, and Leitner spaced repetition, all in pure JavaScript with tests.

## Challenges we ran into
- **Following a child reading aloud.** Speech recognizers revise their guesses, mishear words and drop filler. We built an aligner that commits only final results, shows interim ones as previews, and recovers when a reader skips a whole line.
- **Blocking without being a jailer.** Hard blocks make students uninstall the tool. We chose a calm block page, study tools that always work, and a short wait before a pause: a little friction is enough to interrupt a habit.
- **Race conditions in the extension:** a start and a stop arriving close together could leave sites blocked after a session. We found it in end-to-end testing and fixed it by handling messages one at a time.
- **Accessibility details:** our bold-word-start markup made screen readers read words in halves. We now add it only when that feature is on.

## Accomplishments that we're proud of
- A read-along coach that gives every student something they usually get only one-to-one with an adult.
- A full reading, study and focus toolkit that works with zero setup: no sign-up, no key, no install.
- Real accessibility work: keyboard shortcuts, visible focus, screen-reader labels, reduced-motion support, and right-to-left layout for Arabic and Urdu.

## What we learned
Accessibility is many small details that add up. Wellbeing features work better as gentle nudges than as hard rules. And designing for the hardest case (no internet, no AI, an old laptop) made the whole product faster and simpler.

## What's next for Lumen
- Publish Focus Shield to the Chrome Web Store, and build an Android app that blocks distracting **apps** during focus.
- Pilot Lumen with real teachers and measure reading fluency and homework completion over a term.
- On-device AI, so the tutor and smart rewriting work offline too.

## Built with
javascript, html5, css3, postgresql, neon, wikipedia-api, openai-api, gemini-api, languagetool, web-speech-api, speech-recognition, chrome-extension, manifest-v3, declarativenetrequest, pdf.js, compression-streams, claude, anthropic-api, vercel, service-worker, localstorage

---

## Demo video script (about 3 minutes)
**The full step-by-step guide, with exact clicks and the text to type at every checkpoint, is in [DEMO-GUIDE.md](DEMO-GUIDE.md).** Set up the sample class first by opening https://lumen-woad-two.vercel.app/#demo in Chrome.

1. **0:00 Hook (15 s).** "One in five students struggles to read their homework, studies next to TikTok, and can now paste any answer from AI. Meet Lumen."
2. **0:15 Find my reading style (20 s).** Welcome page, then "Find my reading style". Pick fonts and spacing quickly, then "Use my style". The reader changes.
3. **0:35 Read aloud and read-along (30 s).** Press Space: words light up. Then Read along: read two sentences aloud, skipping a word. Stop: words per minute and words to practise.
4. **1:05 Learn a topic (20 s).** Learn a topic → "photosynthesis". Show a part with its checkpoint, then the explain-it-back step.
5. **1:25 Homework coach (45 s).** In the Class tab as a student, start the teacher's homework. Show the question decoder and the stage 1 checkpoint, a part being written, the draft hiding for the from-memory check. Then **Talk it through**: Lumen asks a spoken question about your own answer, reply out loud, show the result. Hand it in.
6. **2:10 Teacher view (15 s).** Switch to the teacher: the submission shows the writing record (typed vs pasted, checkpoints) and how well the student explained it.
7. **2:25 Focus (20 s).** Focus → "Stressed": a shorter session and breathing. Start, open YouTube: the calm block page. Open Khan Academy: it works.
8. **2:45 Free by design (10 s).** Ask the Tutor "What is chlorophyll?" in offline mode: "Lumen can use Claude, ChatGPT, Gemini or free models, and it works with no AI at all, so it costs nothing to run."
9. **2:55 Close (5 s).** "Lumen: read it your way, learn it yourself. Free, private, and made for every student."
