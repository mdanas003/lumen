// AI-judged checkpoints: asks the server AI whether a student's own-words reply shows understanding.
// Returns { ok, feedback } or null when AI is off or fails, so callers fall back to the offline check.
export async function judge(ctx, { question, reference, answer }) {
  if (!ctx.state.ai || !answer?.trim()) return null;
  try {
    const r = await Promise.race([ctx.ai("judge", { question, text: reference, answer }), new Promise((res) => setTimeout(() => res(null), 15000))]);
    return typeof r?.ok === "boolean" ? { ok: r.ok, feedback: String(r.feedback ?? "") } : null;
  } catch { return null; }
}
