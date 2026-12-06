/**
 * เรียกโมเดลภาษาเพื่อคัดกรองโพสต์ (ฝั่งเซิร์ฟเวอร์เท่านั้น)
 * - Typhoon (หลัก): OpenAI-compatible · https://api.opentyphoon.ai/v1/chat/completions
 * - Gemini (สำรอง): https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
 * ส่งเฉพาะข้อความโพสต์ (NFR-05) · ทุกฟังก์ชัน throw เมื่อเรียกไม่สำเร็จ ให้ผู้เรียกตัดสินใจ fallback
 */
import "server-only";

export const TYPHOON_URL = "https://api.opentyphoon.ai/v1/chat/completions";
export const TYPHOON_DEFAULT_MODEL = "typhoon-v2.5-30b-a3b-instruct";
export const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";

/** ผลที่โมเดลตอบ (ยังไม่ตรวจความถูกต้องของหมวด) */
export type LlmJudgement = { block: boolean; categories: string[]; reasonTh: string };

export type LlmPrompt = { system: string; user: string };

const MAX_TOKENS = 200;

/** เรียก fetch พร้อมเส้นตาย — ถ้า fetch ไม่สนใจ signal ก็ยังตัดจบด้วย race */
async function fetchWithDeadline(url: string, init: RequestInit, ms: number): Promise<Response> {
  if (ms <= 0) throw new Error("no time left");
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`timeout after ${ms}ms`));
    }, ms);
  });
  try {
    return await Promise.race([fetch(url, { ...init, signal: controller.signal }), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** ดึง JSON ก้อนแรกออกจากคำตอบ (รองรับ ```json … ``` และข้อความเกินมา) แล้วตรวจรูปแบบ */
export function parseJudgement(raw: string): LlmJudgement {
  const text = raw.replace(/```(?:json)?/gi, "").trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in reply");
  const obj: unknown = JSON.parse(text.slice(start, end + 1));
  if (!obj || typeof obj !== "object") throw new Error("reply is not an object");
  const o = obj as Record<string, unknown>;
  if (typeof o.block !== "boolean") throw new Error("reply has no boolean `block`");
  const categories = Array.isArray(o.categories) ? o.categories.filter((c): c is string => typeof c === "string") : [];
  const reasonTh = typeof o.reason_th === "string" ? o.reason_th : "";
  return { block: o.block, categories, reasonTh };
}

export async function askTyphoon(prompt: LlmPrompt, ms: number): Promise<LlmJudgement> {
  const key = process.env.TYPHOON_API_KEY;
  if (!key) throw new Error("TYPHOON_API_KEY not set");
  const res = await fetchWithDeadline(
    TYPHOON_URL,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.TYPHOON_MODEL || TYPHOON_DEFAULT_MODEL,
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
        temperature: 0,
        max_tokens: MAX_TOKENS,
      }),
    },
    ms,
  );
  if (!res.ok) throw new Error(`typhoon HTTP ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
  const content = json.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("typhoon reply has no content");
  return parseJudgement(content);
}

export async function askGemini(prompt: LlmPrompt, ms: number): Promise<LlmJudgement> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not set");
  const model = process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL;
  const res = await fetchWithDeadline(
    `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt.system }] },
        contents: [{ role: "user", parts: [{ text: prompt.user }] }],
        generationConfig: { temperature: 0, maxOutputTokens: MAX_TOKENS, responseMimeType: "application/json" },
      }),
    },
    ms,
  );
  if (!res.ok) throw new Error(`gemini HTTP ${res.status}`);
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: unknown }[] } }[] };
  const text = json.candidates?.[0]?.content?.parts
    ?.map((p) => (typeof p.text === "string" ? p.text : ""))
    .join("");
  if (!text) throw new Error("gemini reply has no text");
  return parseJudgement(text);
}
