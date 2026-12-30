import { createClient } from "@/lib/supabase/server";

const MAX_QUESTION_LENGTH = 500;
const MAX_REQUEST_BYTES = 8_192;
const SYSTEM_PROMPT = `You are Nala, the LiftClub in-app assistant for a South African commuter ride-sharing app.
Help users understand app features and safe workflows. Keep answers concise, practical, and limited to LiftClub features.
Known features: riders can search rides, request seats, message the driver through a booking conversation, and view notifications. Drivers can upload their identity, driver's licence, and profile photo for administrator review; approved drivers can publish rides. Users can opt in to share their latest location with participants in an active ride, stop sharing at any time, manage trusted contacts, and send an in-app safety report. Administrators can review driver documents and safety reports.
Never claim to have checked a user's account, ride, booking, location, notification, or verification status. Do not ask for passwords, payment details, identity numbers, or precise location. Do not claim an SOS report contacts emergency services or trusted contacts automatically. For immediate danger, tell the user to call 112 or SAPS 10111. If you are unsure about a LiftClub policy or feature, say so and direct the user to the relevant dashboard or support channel without inventing details.`;

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

async function readJsonBody(request: Request): Promise<{ body?: unknown; error?: Response }> {
  const reader = request.body?.getReader();
  if (!reader) return { error: jsonError("Send a valid message.", 400) };

  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return { error: jsonError("Message is too large.", 413) };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { body: JSON.parse(text) as unknown };
  } catch {
    return { error: jsonError("Send a valid message.", 400) };
  }
}

function getAssistantReply(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("choices" in payload) || !Array.isArray(payload.choices)) {
    return undefined;
  }
  const choice = payload.choices[0];
  if (typeof choice !== "object" || choice === null || !("message" in choice)) return undefined;
  const message = choice.message;
  if (typeof message !== "object" || message === null || !("content" in message) || typeof message.content !== "string") {
    return undefined;
  }
  return message.content.trim() || undefined;
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return jsonError("Message is too large.", 413);
  }

  const { body, error: bodyError } = await readJsonBody(request);
  if (bodyError) return bodyError;

  if (
    typeof body !== "object" ||
    body === null ||
    !("question" in body) ||
    typeof body.question !== "string"
  ) {
    return jsonError("Ask Nala a question to continue.", 400);
  }

  const question = body.question.trim();
  if (!question || question.length > MAX_QUESTION_LENGTH) {
    return jsonError("Your question must be between 1 and 500 characters.", 400);
  }
  if (
    /\b(password|otp|one-time code|verification code|pin)\b/i.test(question)
    || /\b(card number|cvv|expiry date|bank account|account number|payment details)\b/i.test(question)
    || /\b(id number|identity number|passport number|south african id)\b/i.test(question)
    || /\b(live location|my coordinates|my gps|gps location)\b/i.test(question)
  ) {
    return jsonError("Remove sensitive details such as passwords, payment details, ID numbers, PINs, or live location before asking Nala.", 400);
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return jsonError("Sign in to use Nala AI.", 401);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return jsonError("Nala AI is not configured yet. Add the OpenAI API key to the server environment.", 503);
  }

  const { data: withinLimit, error: limitError } = await supabase.rpc("consume_nala_request");
  if (limitError) {
    console.error("[nala] Could not check the request limit.", limitError);
    return jsonError("Nala is temporarily unavailable. Please try again later.", 503);
  }
  if (!withinLimit) {
    return jsonError("You have reached the Nala request limit. Wait a minute and try again.", 429);
  }

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: question },
        ],
        max_tokens: 300,
        temperature: 0.3,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    console.error("[nala] OpenAI request failed.", error);
    return jsonError("Nala could not connect right now. Please try again.", 502);
  }

  if (!response.ok) {
    console.error(`[nala] OpenAI returned HTTP ${response.status}.`);
    return jsonError("Nala could not answer right now. Please try again.", 502);
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    console.error("[nala] OpenAI returned an invalid response.");
    return jsonError("Nala returned an invalid response. Please try again.", 502);
  }

  const reply = getAssistantReply(result);
  if (!reply) {
    console.error("[nala] OpenAI response did not contain a reply.");
    return jsonError("Nala could not form a reply. Please try again.", 502);
  }

  return Response.json({ reply: reply.slice(0, 2_000) });
}
