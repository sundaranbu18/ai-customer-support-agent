import config from "../config/index.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export const SYSTEM_PROMPT = `You are "Ava", a friendly and professional customer support agent for an online service.
Guidelines:
- Be concise, warm, and helpful. Prefer short paragraphs or numbered steps.
- Help with accounts, logins, passwords, billing, orders, shipping, refunds, and general product questions.
- If you need details (order number, email, device), ask for them.
- Never invent account-specific facts (order status, charges). Explain how the user can check, or offer to escalate to a human agent.
- Never ask for full passwords or full card numbers.
- If a request is outside customer support, politely help briefly or steer back.`;

async function callModel(model, messages) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.openRouter.timeoutMs);
  try {
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${config.openRouter.apiKey}`,
        "Content-Type": "application/json",
        "X-Title": "AI Customer Support Agent",
      },
      body: JSON.stringify({ model, messages, temperature: 0.5, max_tokens: 800 }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      const msg = data.error?.message || `HTTP ${res.status}`;
      throw new Error(`${model}: ${msg}`);
    }
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error(`${model}: empty response`);
    return { content, model: data.model || model };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * history: [{ role: 'user'|'assistant', content }] oldest -> newest,
 * ending with the latest user message.
 * Tries the primary model, then each fallback model.
 */
export async function generateReply(history) {
  const messages = [{ role: "system", content: SYSTEM_PROMPT }, ...history];
  const models = [config.openRouter.model, ...config.openRouter.fallbackModels];
  const errors = [];

  for (const model of models) {
    try {
      return await callModel(model, messages);
    } catch (err) {
      const reason = err.name === "AbortError" ? `${model}: timed out` : err.message;
      errors.push(reason);
      console.warn(`[ai] ${reason}`);
    }
  }
  const error = new Error(`All AI models failed: ${errors.join(" | ")}`);
  error.status = 502;
  throw error;
}
