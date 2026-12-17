// Lumen Class: teachers create a class, assign homework and classwork, and see each student's work.
// No emails or passwords: a teacher gets a class code (to share) and a private teacher key; a student joins
// with the class code and a first name and gets a private student token. Keys are stored only as SHA-256 hashes.
// POST /api/school { action, ... }   Database: Neon Postgres (DATABASE_URL, set by the Vercel Neon integration).
import { neon } from "@neondatabase/serverless";
import { createHash, randomBytes } from "node:crypto";

const RATE = { windowMs: 60_000, max: 60 };
const hits = new Map();
let sql;
let ready;

const hash = (s) => createHash("sha256").update(String(s)).digest("hex");
const token = (n = 18) => randomBytes(n).toString("base64url");
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const classCode = () => Array.from(randomBytes(6), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
const str = (v, max) => String(v ?? "").trim().slice(0, max);

async function db() {
  sql ??= neon(process.env.DATABASE_URL);
  ready ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS classes (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, school TEXT, teacher TEXT, teacher_key TEXT NOT NULL, created TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS students (id SERIAL PRIMARY KEY, class_id INT REFERENCES classes(id) ON DELETE CASCADE, name TEXT NOT NULL, token TEXT UNIQUE NOT NULL, created TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS assignments (id SERIAL PRIMARY KEY, class_id INT REFERENCES classes(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL, instructions TEXT, question TEXT, reading_title TEXT, reading_text TEXT, cards JSONB, due DATE, no_paste BOOLEAN DEFAULT false, created TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS submissions (id SERIAL PRIMARY KEY, assignment_id INT REFERENCES assignments(id) ON DELETE CASCADE, student_id INT REFERENCES students(id) ON DELETE CASCADE, status TEXT, answer TEXT, stats JSONB, feedback TEXT, updated TIMESTAMPTZ DEFAULT now(), UNIQUE (assignment_id, student_id))`;
  })();
  try { await ready; } catch (e) { ready = null; throw e; }
  return sql;
}

async function teacherClass(sql, b) {
  const rows = await sql`SELECT * FROM classes WHERE code = ${str(b.code, 12).toUpperCase()} AND teacher_key = ${hash(b.key)}`;
  if (!rows[0]) throw Object.assign(new Error("Class code or teacher key is wrong."), { status: 403 });
  return rows[0];
}
async function student(sql, b) {
  const rows = await sql`SELECT s.*, c.name AS class_name, c.code, c.school, c.teacher FROM students s JOIN classes c ON c.id = s.class_id WHERE s.token = ${hash(b.token)}`;
  if (!rows[0]) throw Object.assign(new Error("We couldn't find you in that class. Join again with the class code."), { status: 403 });
  return rows[0];
}

const actions = {
  async create_class(sql, b) {
    const name = str(b.name, 80);
    if (!name) throw Object.assign(new Error("Give the class a name."), { status: 400 });
    const key = token();
    for (let i = 0; i < 5; i++) {
      const code = classCode();
      try {
        await sql`INSERT INTO classes (code, name, school, teacher, teacher_key) VALUES (${code}, ${name}, ${str(b.school, 120)}, ${str(b.teacher, 80)}, ${hash(key)})`;
        return { code, key, name };
      } catch (e) { if (!/unique/i.test(e.message)) throw e; }
    }
    throw new Error("Couldn't create a class code. Try again.");
  },

  async teacher_view(sql, b) {
    const c = await teacherClass(sql, b);
    const students = await sql`SELECT id, name, created FROM students WHERE class_id = ${c.id} ORDER BY name`;
    const assignments = await sql`SELECT id, kind, title, instructions, question, reading_title, due, no_paste, created, jsonb_array_length(COALESCE(cards, '[]'::jsonb)) AS card_count FROM assignments WHERE class_id = ${c.id} ORDER BY created DESC`;
    const subs = await sql`SELECT sub.id, sub.assignment_id, sub.student_id, sub.status, sub.answer, sub.stats, sub.feedback, sub.updated FROM submissions sub JOIN assignments a ON a.id = sub.assignment_id WHERE a.class_id = ${c.id}`;
    return { class: { code: c.code, name: c.name, school: c.school, teacher: c.teacher }, students, assignments, submissions: subs };
  },

  async assign(sql, b) {
    const c = await teacherClass(sql, b);
    const kind = ["homework", "classwork"].includes(b.kind) ? b.kind : "homework";
    const title = str(b.title, 160);
    if (!title) throw Object.assign(new Error("Give the assignment a title."), { status: 400 });
    const cards = Array.isArray(b.cards) ? b.cards.slice(0, 60).map((x) => ({ q: str(x.q, 300), a: str(x.a, 300), wrong: (x.wrong ?? []).slice(0, 3).map((w) => str(w, 300)) })) : [];
    const due = /^\d{4}-\d{2}-\d{2}$/.test(b.due ?? "") ? b.due : null;
    const rows = await sql`INSERT INTO assignments (class_id, kind, title, instructions, question, reading_title, reading_text, cards, due, no_paste)
      VALUES (${c.id}, ${kind}, ${title}, ${str(b.instructions, 2000)}, ${str(b.question, 2000)}, ${str(b.readingTitle, 200) || null}, ${str(b.readingText, 60000) || null}, ${JSON.stringify(cards)}, ${due}, ${Boolean(b.noPaste)}) RETURNING id`;
    return { id: rows[0].id };
  },

  async delete_assignment(sql, b) {
    const c = await teacherClass(sql, b);
    await sql`DELETE FROM assignments WHERE id = ${Number(b.id)} AND class_id = ${c.id}`;
    return { ok: true };
  },

  async feedback(sql, b) {
    const c = await teacherClass(sql, b);
    await sql`UPDATE submissions SET feedback = ${str(b.feedback, 3000)} WHERE id = ${Number(b.id)} AND assignment_id IN (SELECT id FROM assignments WHERE class_id = ${c.id})`;
    return { ok: true };
  },

  async remove_student(sql, b) {
    const c = await teacherClass(sql, b);
    await sql`DELETE FROM students WHERE id = ${Number(b.id)} AND class_id = ${c.id}`;
    return { ok: true };
  },

  async join(sql, b) {
    const name = str(b.name, 40);
    if (!name) throw Object.assign(new Error("Type your first name."), { status: 400 });
    const rows = await sql`SELECT id, name, school, teacher FROM classes WHERE code = ${str(b.code, 12).toUpperCase()}`;
    if (!rows[0]) throw Object.assign(new Error("No class has that code. Check it with your teacher."), { status: 404 });
    const t = token();
    await sql`INSERT INTO students (class_id, name, token) VALUES (${rows[0].id}, ${name}, ${hash(t)})`;
    return { token: t, className: rows[0].name, school: rows[0].school, teacher: rows[0].teacher };
  },

  async student_view(sql, b) {
    const s = await student(sql, b);
    const assignments = await sql`SELECT a.id, a.kind, a.title, a.instructions, a.question, a.reading_title, a.reading_text, a.cards, a.due, a.no_paste, a.created,
      sub.status, sub.feedback, sub.updated FROM assignments a LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ${s.id}
      WHERE a.class_id = ${s.class_id} ORDER BY a.created DESC`;
    return { me: { name: s.name }, class: { name: s.class_name, code: s.code, school: s.school, teacher: s.teacher }, assignments };
  },

  async submit(sql, b) {
    const s = await student(sql, b);
    const a = await sql`SELECT id FROM assignments WHERE id = ${Number(b.assignmentId)} AND class_id = ${s.class_id}`;
    if (!a[0]) throw Object.assign(new Error("That assignment no longer exists."), { status: 404 });
    const status = ["started", "done"].includes(b.status) ? b.status : "done";
    await sql`INSERT INTO submissions (assignment_id, student_id, status, answer, stats, updated) VALUES (${a[0].id}, ${s.id}, ${status}, ${str(b.answer, 40000)}, ${JSON.stringify(b.stats ?? {}).slice(0, 20000)}, now())
      ON CONFLICT (assignment_id, student_id) DO UPDATE SET status = EXCLUDED.status, answer = COALESCE(NULLIF(EXCLUDED.answer, ''), submissions.answer), stats = EXCLUDED.stats, updated = now()`;
    return { ok: true };
  },
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ school: Boolean(process.env.DATABASE_URL) });
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: "Classes aren't set up on this server yet." });
  const ip = String(req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "local").split(",")[0].trim();
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE.windowMs);
  list.push(now); hits.set(ip, list);
  if (list.length > RATE.max) return res.status(429).json({ error: "Too many requests. Wait a minute and try again." });

  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { return res.status(400).json({ error: "Bad JSON" }); } }
  b ??= {};
  const fn = actions[b.action];
  if (!fn) return res.status(400).json({ error: "Unknown action" });
  try {
    return res.status(200).json(await fn(await db(), b));
  } catch (e) {
    return res.status(e.status ?? 500).json({ error: e.status ? e.message : "The class server had a problem. Try again." });
  }
}
