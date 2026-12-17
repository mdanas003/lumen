// Local dev server: serves the static site and the same /api/ai handler Vercel runs.
// Usage: node dev-server.mjs   (PORT env to change the port, default 5173)
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import handler from "./api/ai.js";
import { existsSync, readFileSync } from "node:fs";

// Load .env.local (from `vercel env pull`) so /api/school can reach the database locally.
const envFile = new URL("./.env.local", import.meta.url);
if (existsSync(envFile)) for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)="?(.*?)"?$/);
  if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
}
const school = (await import("./api/school.js")).default;

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 5173;
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8",
};

function shim(res) {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(obj)); return res; };
  return res;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/school") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = raw; }
    return school(req, shim(res));
  }
  if (url.pathname === "/api/ai") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = raw; }
    if (process.env.LUMEN_MOCK_AI === "1") return mock(req, shim(res));
    return handler(req, shim(res));
  }
  let file = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
  if (!file.startsWith(root)) { res.statusCode = 403; return res.end(); }
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
    const data = await readFile(file);
    res.setHeader("Content-Type", types[path.extname(file)] ?? "application/octet-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.end(data);
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}).listen(port, () => console.log(`Lumen running at http://localhost:${port}`));

// Canned AI replies for testing the AI screens without a key: LUMEN_MOCK_AI=1 node dev-server.mjs
// Local testing only; never used on the deployed site.
function mock(req, res) {
  if (req.method === "GET") return res.json({ ai: true, model: "mock", providers: ["Mock AI"] });
  const b = req.body ?? {};
  const replies = {
    simplify: { text: "[MOCK] Plants make their own food. They use sunlight to do it.\n\nThe green stuff in leaves is called chlorophyll. It catches the light.", keyPoints: ["[MOCK] Plants use light to make food.", "Chlorophyll catches light."] },
    define: { word: b.word, say: "MOCK-say", meaning: `[MOCK] What "${b.word}" means here.`, example: "An example sentence." },
    cards: { cards: [1, 2, 3, 4].map((n) => ({ q: `[MOCK] Question ${n}?`, a: `Answer ${n}`, wrong: ["Wrong A", "Wrong B", "Wrong C"] })) },
    explain: { answer: "[MOCK] Think of a leaf like a tiny kitchen powered by sunlight." },
    ocr: { title: "[MOCK] Photo page", text: "[MOCK] Text read from the photo." },
    viva_questions: { questions: ["[MOCK] You said bread prices rose. Why did that make people angry?", "[MOCK] What does 'taxes' mean in your answer?"] },
    viva_assess: { level: "strong", summary: "[MOCK] Explained both points clearly.", praise: "[MOCK] Great explaining!", next: "Practise linking causes." },
    judge: { ok: String(b.answer ?? "").split(/\s+/).length >= 6, feedback: String(b.answer ?? "").split(/\s+/).length >= 6 ? "[MOCK] Yes, that's the idea." : "[MOCK] Think about what the paragraph is mainly about." },
    tutor: { answer: "[MOCK] Good question! What do you already know about it?", by: "Mock AI" },
  };
  setTimeout(() => res.json(replies[b.task] ? { ...replies[b.task], _by: "Mock AI" } : { error: "Unknown task" }), 400);
}
