# HANDOFF

## Laptop

### 2026-12-17 (evening: product iteration)
- **Done:** Added four features, each in its own module: read-along coach (`js/readalong.js`, `js/align.js` aligner with tests); focus sessions with a mood check-in, breathing, Study Hub, block list and strict mode (`js/focus.js`); the Focus Shield MV3 extension (`extension/`, zip at `downloads/lumen-focus-shield.zip`, install page `shield.html`); the "Find my reading style" wizard (`js/wizard.js`); share links and the progress dashboard (`js/share.js`, `js/progress.js`). 16 unit tests pass. Redeployed to https://lumen-woad-two.vercel.app.
- **Decided:** The user wants the repo kept **private** for now and to keep improving the product before going public. They chose all four features. Blocking phone apps (like Regain) isn't possible from a web app: it's a browser extension now, with an Android app on the roadmap.
- **Found:** Tested the extension end to end in headless Edge (`--load-extension` plus DevTools protocol): YouTube blocked during focus, Wikipedia allowed, strict mode works, everything unblocked after the session. A start/stop race left rules behind; fixed by handling messages one at a time and re-checking the session before adding rules. Read-along was tested with a simulated recognizer only (the app's browser pane has no mic), so test it with a real mic in Chrome. Windows PowerShell 5.1 breaks `git commit -m` messages that contain double quotes: commit through Bash with `-F -`.
- **Next:** Real-mic test of read-along in Chrome; install Focus Shield in the user's Chrome for the video; set `ANTHROPIC_API_KEY`; record the video (new script in `docs/SUBMISSION.md`); the user submits on Devpost with their Ryze ID.

### 2026-12-17
- **Done:** Built Lumen from scratch in `D:\Hackathons\lumen` (repo `mdanas003/lumen`, branch `main`): static reader UI, offline text engine, spaced repetition, read-aloud, Claude API function `api/ai.js`, dev server with `LUMEN_MOCK_AI=1` mock mode, 8 unit tests passing. Tested in the browser: offline simplify, flashcards, quiz, presets, dictionary lookup, add-reading, mobile layout, word highlighting (with a simulated voice), and the AI screens (mock).
- **Decided:** Primary track is Accessible Education. No build step, plain JS. Every feature has an offline fallback, so judges can use it without a key. Model `claude-opus-5-5` at low effort.
- **Found:** Devpost pages block automated fetches (Cloudflare). The official rules are at ryzeapp.org/hackathon: deadline Dec 17, 11:45 PM PST; submit on Devpost with the Ryze submission ID. There is no Claude credential on this laptop, so the real AI path is untested against the live API (a fake key reached Anthropic and got the expected 401). The browser pane's speech engine doesn't play audio, so test read-aloud in real Chrome.
- **Done (deploy):** Deployed to Vercel production: https://lumen-woad-two.vercel.app (Vercel project `lumen`, not linked to Git, so redeploy with `vercel deploy --prod` from the folder). `.vercelignore` keeps tests, docs and the dev server off the site. Checked the live site: pages, `/api/ai` (offline mode), samples, simplify, cards and fonts work. The service worker can't register in the app's built-in browser; check it in real Chrome.
- **Next:** Set `ANTHROPIC_API_KEY` on Vercel (`vercel env add ANTHROPIC_API_KEY production`, then redeploy) when the user has a key. Make the repo public if Devpost judges need it. Record a 2–3 minute demo video (script in `docs/SUBMISSION.md`). The user fills in the Devpost form with their Ryze ID.

## Lab
