# HANDOFF

## Laptop

### 2026-12-17
- **Done:** Built Lumen from scratch in `D:\Hackathons\lumen` (repo `mdanas003/lumen`, branch `main`): static reader UI, offline text engine, spaced repetition, read-aloud, Claude API function `api/ai.js`, dev server with `LUMEN_MOCK_AI=1` mock mode, 8 unit tests passing. Tested in the browser: offline simplify, flashcards, quiz, presets, dictionary lookup, add-reading, mobile layout, word highlighting (with a simulated voice), and the AI screens (mock).
- **Decided:** Primary track is Accessible Education. No build step, plain JS. Every feature has an offline fallback, so judges can use it without a key. Model `claude-opus-5-5` at low effort.
- **Found:** Devpost pages block automated fetches (Cloudflare). The official rules are at ryzeapp.org/hackathon: deadline Dec 17, 11:45 PM PST; submit on Devpost with the Ryze submission ID. There is no Claude credential on this laptop, so the real AI path is untested against the live API (a fake key reached Anthropic and got the expected 401). The browser pane's speech engine doesn't play audio, so test read-aloud in real Chrome.
- **Next:** Deploy to Vercel and set `ANTHROPIC_API_KEY` (needs the user's OK and key). Make the repo public if Devpost judges need it. Record a 2–3 minute demo video (script in `docs/SUBMISSION.md`). The user fills in the Devpost form with their Ryze ID.

## Lab
