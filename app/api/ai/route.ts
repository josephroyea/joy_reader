import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ fallback: true, error: "OPENAI_API_KEY is not configured." }, { status: 200 });
  try {
    const body = await req.json();
    const kind = body.kind === "qa" ? "qa" : "summary";
    const text = String(body.text || "").slice(0, 90000);
    if (!text.trim()) return NextResponse.json({ error: "No extracted PDF text was provided." }, { status: 400 });
    const instruction = kind === "summary"
      ? `Create a ${body.length || "Medium"} length study summary. Return strict JSON with keys executive (3-5 sentences), takeaways (5-8 concise strings), terms (array of {term,definition}).`
      : `Create ${Math.min(20, Math.max(5, Number(body.count) || 10))} concise study question-answer pairs. Return strict JSON object with a "questions" array of objects with keys question, answer, page (omit page if unknown). Do not invent page numbers.`;
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model, temperature: 0.3, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are a precise study assistant. Use only facts in the supplied document. Return valid JSON only." },
          { role: "user", content: `${instruction}\n\nDOCUMENT TEXT:\n${text}` }
        ]
      }),
      signal: AbortSignal.timeout(55000)
    });
    if (!response.ok) {
      const message = await response.text();
      const status = response.status === 429 ? 429 : response.status;
      return NextResponse.json({ error: status === 429 ? "AI rate limit reached. Try again later." : `AI provider error (${status}).` }, { status: status === 429 ? 429 : 502 });
    }
    const payload = await response.json();
    const raw = payload.choices?.[0]?.message?.content;
    if (!raw) throw new Error("AI returned an empty response.");
    const parsed = JSON.parse(raw);
    const result = kind === "summary" ? parsed : (Array.isArray(parsed) ? parsed : parsed.questions);
    if (!result || (kind === "qa" && !Array.isArray(result))) throw new Error("AI response format was invalid.");
    return NextResponse.json({ result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected AI error.";
    return NextResponse.json({ error: message.includes("timeout") ? "AI request timed out. Try a shorter document." : "Unable to generate AI content right now." }, { status: 500 });
  }
}
