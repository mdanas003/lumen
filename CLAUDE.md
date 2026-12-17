# Lumen

Accessible study reader built for Ryze Hacks 2026 (deadline Dec 17, 11:45 PM PST = Dec 18, 1:15 PM IST). See `PLAN.md` for the idea and `HANDOFF.md` for the session log.

## Layout
- `index.html`, `css/styles.css`, `js/*.js`: static site, plain ES modules, no build step.
- `js/offline.js`: offline text tools (simplify, key points, flashcards, stats). Pure functions, unit tested.
- `js/srs.js`: Leitner spaced repetition. `js/speech.js`: read-aloud with word highlighting. `js/syllables.js`: syllable display.
- `api/ai.js`: Vercel serverless function. Provider chain: Claude (`ANTHROPIC_API_KEY`, `claude-opus-5-5`) → Groq (`GROQ_API_KEY`) → Gemini (`GEMINI_API_KEY`). With none set the app runs in offline mode.
- `js/viva.js` (talk-it-through spoken check), `js/aicheck.js` (AI-judged checkpoints, null when AI is off).
- `js/learn.js` (Wikipedia topics + learning journey), `js/write.js` (staged homework coach), `js/coach.js` (pure homework logic, tested), `js/planner.js`, `js/tutor.js` (multi-provider tutor; keys stay in the browser), `js/school.js` + `api/school.js` (classes on Neon Postgres, `DATABASE_URL` from the Vercel Neon integration; `vercel env pull .env.local` for local dev).
- `dev-server.mjs`: local server. `LUMEN_MOCK_AI=1` returns canned AI replies for UI testing (local only).

## Commands
- `npm install`, then `npm run dev` (http://localhost:5173) and `npm test`.

## Rules
- Every feature must keep working with AI off.
- Never commit `.env` files or keys.
