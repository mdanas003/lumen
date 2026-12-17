# Lumen

Accessible study reader built for Ryze Hacks 2026 (deadline Dec 17, 11:45 PM PST = Dec 18, 1:15 PM IST). See `PLAN.md` for the idea and `HANDOFF.md` for the session log.

## Layout
- `index.html`, `css/styles.css`, `js/*.js`: static site, plain ES modules, no build step.
- `js/offline.js`: offline text tools (simplify, key points, flashcards, stats). Pure functions, unit tested.
- `js/srs.js`: Leitner spaced repetition. `js/speech.js`: read-aloud with word highlighting. `js/syllables.js`: syllable display.
- `api/ai.js`: Vercel serverless function calling Claude (`claude-opus-5-5`). Needs `ANTHROPIC_API_KEY` in the environment; without it the app runs in offline mode.
- `dev-server.mjs`: local server. `LUMEN_MOCK_AI=1` returns canned AI replies for UI testing (local only).

## Commands
- `npm install`, then `npm run dev` (http://localhost:5173) and `npm test`.

## Rules
- Every feature must keep working with AI off.
- Never commit `.env` files or keys.
