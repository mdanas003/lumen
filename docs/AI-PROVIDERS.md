# Lumen Tutor: AI providers, priority order, and why

Lumen's tutor is one chat screen that can use many AI models. It tries them in a priority order and moves to the next one when a provider hits its usage limit, rejects the key, declines a request, or doesn't answer within 60 seconds. Every reply says which model answered and why any earlier ones were skipped.

## How students connect (and why not "log in with your subscription")
Consumer subscriptions (Claude Pro/Max, ChatGPT Plus, Google AI Pro/Gemini) **don't let other apps sign in and use them**. Logging in on a student's behalf would mean handling their password and automating their account. That breaks those services' terms, could get accounts banned, and would put children's credentials on our server. So Lumen offers two safe routes:

1. **Open in your chatbot.** One click opens Claude, ChatGPT, Gemini, Copilot, Perplexity, Grok or DeepSeek in a new tab with a tutor prompt written for that model. The student uses their own subscription, already signed in. Lumen never sees the login or the conversation. Claude, ChatGPT, Copilot, Perplexity and Grok accept the prompt in the link. For Gemini and DeepSeek, Lumen copies it so the student can paste it.
2. **Connect AI accounts (API keys).** A student, parent or school adds a key once. Keys are stored **only on that device** (localStorage) and sent directly from the browser to the provider, never to Lumen's server. Several providers have free plans.

With no keys at all, the tutor still answers, in this order: on-device AI (Chrome's built-in model, if the computer supports it), then Lumen's own server model (only if the school's deployment has a key), then a free answer from Simple English Wikipedia with a button to turn it into a step-by-step lesson. **The cost to Lumen is zero by default.**

## Lumen's own server AI (free for everyone)
`api/ai.js` works with whichever keys are set on Vercel and tries them in this order, moving on when one hits a limit or fails:

| Env variable | Provider | Default model (override with) | Cost |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Claude | `claude-opus-5-5` | Paid per use |
| `GROQ_API_KEY` | Llama on Groq | `llama-3.3-70b-versatile` (`GROQ_MODEL`) | Free tier |
| `GEMINI_API_KEY` | Gemini | `gemini-3.8-flash` (`GEMINI_MODEL`) | Free tier (Google may use free-tier data to improve its products) |

With a free Groq key alone, every visitor gets AI simplifying, word help, flashcards, tutor chat, AI-judged checkpoints and talk-it-through questions, at no cost to us. Reading photos needs Claude or Gemini. If every server provider is busy, the app falls back to its offline tools.

## Default priority order

| # | Provider | Default model (editable; "Newest model" asks the provider) | Free plan | Why it's here |
|---|---|---|---|---|
| 1 | Claude (Anthropic) | `claude-opus-5-5` | No | Best fit for tutoring: strongest at following "don't just give the answer" instructions, careful with facts, and good at long readings. It also has server-side safety fallbacks. |
| 2 | ChatGPT (OpenAI) | `gpt-6.2-sol` | No | Frontier reasoning model with the largest student user base; a strong general fallback. |
| 3 | Gemini (Google) | `gemini-3.8-flash` | Yes | Near-frontier quality with a generous free tier. The best free option. |
| 4 | Llama on Groq | `llama-3.3-70b-versatile` | Yes | Open model, very fast and free. Good for explanations and quizzes. |
| 5 | Mistral | `mistral-small-latest` | Yes | Free tier and strong multilingual support (French, Spanish and more). |
| 6 | DeepSeek | `deepseek-chat` | Low cost | Very cheap, strong at maths and step-by-step reasoning. |
| 7 | OpenRouter | `openrouter/free` | Yes | One key reaches many free models; a last online safety net. |
| 9 | On-device AI (Chrome) | built in | Free | Private and offline, but a small model, so it comes after the cloud models. |
| 8 | Lumen's server | whichever server key is set (see above) | Free for students | Free built-in AI when the deployment has a Groq/Gemini/Claude key. |
| — | Wikipedia (Simple English) | — | Free | Always available. Not a chatbot, but a reliable free explanation. |

Students and schools can reorder, turn off, or change the model for any provider in **Tutor → Connect AI accounts**.

### How the order was chosen
We ranked providers on four things, in this order:

1. **Tutoring behaviour.** Does the model keep teaching instead of handing over answers when a student pushes ("just write it")? For a homework tool this matters more than raw scores.
2. **Overall quality.** Measured by public, regularly updated leaderboards that compare models on reasoning, maths, coding and instruction following, such as [LMArena](https://lmarena.ai) (human preference votes) and [Artificial Analysis](https://artificialanalysis.ai) (an index across standard benchmarks). At the time of writing, the Claude, GPT and Gemini frontier models lead these boards, with open models (Llama, Mistral, DeepSeek) behind them.
3. **Cost to the student.** Free tiers rank ahead of paid ones of similar quality, which is why Gemini comes before the open models and OpenRouter's free models are included.
4. **Privacy and safety.** Providers with strong safety systems and clear data policies first. On-device AI is the most private, but small models are weaker tutors, so it's the first fallback after the cloud models.

Leaderboards change monthly, so the order is a sensible default, not a fixed truth. That's why it's editable and why model names can be refreshed automatically.

## Prompts tuned per model family
All providers get the same tutoring rules (teach in small steps, check understanding, never write graded homework, be kind, admit uncertainty), written in the format each family follows best:

| Family | Format | Why |
|---|---|---|
| Claude | Rules in plain prose, the task and the student's material in XML tags (`<task>`, `<student_context>`), and the material marked as data, not instructions | Claude is trained to use XML tags to separate instructions from material, which also protects against instructions hidden inside a reading. |
| GPT (ChatGPT, Copilot) | Markdown sections (`# Role`, `# Rules`, `# Task`, `# Format`), with the most important rule repeated at the end | GPT models follow clearly sectioned prompts well and weight the end of the prompt strongly. |
| Gemini | Task first, then short bullet rules, then a length cap | Gemini follows the task best when it comes first, and long answers need a cap. |
| Open and small models (Llama, Mistral, DeepSeek, on-device) | Four numbered rules plus one worked example ("Just write my essay" → the tutor offers help instead) | Smaller models follow short numbered rules and a concrete example far more reliably than long prose. |

### Tutor modes
- **Teach me step by step:** a learning journey. It asks what you know, explains one small idea, checks with a question, then moves on, ending with a recap.
- **Explain simply:** short explanation with an everyday analogy, then a check question.
- **Check my answer:** feedback on the student's own answer as hints, never a rewrite.
- **Quiz me:** one question at a time, getting harder.
- **Homework hint:** switched on automatically from the homework coach. One small hint or question for the current stage; never the answer.

## Homework integrity
The tutor is one layer. The homework coach adds the others:
- Work happens in five stages (understand → ideas → plan → write → review), and each stage ends with a checkpoint about that stage.
- While writing, the draft is hidden at each checkpoint and the student explains it from memory.
- **Talk it through:** after writing, the student answers 2 spoken follow-up questions about their own answer (AI-written when AI is on, otherwise built from their draft). The result goes to the teacher and is required before handing in class homework.
- **AI-judged checkpoints:** with AI on, "explain it in your own words" checkpoints are judged for understanding, not just key words, with a hint when the reply misses the idea. Offline, a key-word check is used.
- A writing record (typed vs pasted, time spent, text copied from the source, checkpoints passed) goes to the teacher with the answer. Teachers can turn pasting off.

No tool can make AI misuse impossible. Lumen makes doing the work yourself the easiest path, and makes the process visible.
