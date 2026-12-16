import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import {
  ASK_FLEET_PROMPT,
  DRAFT_CUSTOMER_MESSAGE_PROMPT,
  EXPLAIN_DELAY_PROMPT,
  GEMINI_MODEL,
  GEMINI_TEMPERATURE,
  PARSE_UPDATE_TEXT_PROMPT,
  SYSTEM_INSTRUCTION,
  fillTemplate,
} from './prompts';
import type { ParsedMilestone, Shipment } from './types';

export type GeminiResult<T> =
  | { ok: true; data: T; error: null }
  | { ok: false; data: null; error: string };

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

function getTodayIstDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function isValidNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function validateParsedMilestone(value: unknown): value is ParsedMilestone {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    'name' in record &&
    'locationName' in record &&
    'time' in record &&
    isValidNullableString(record.name) &&
    isValidNullableString(record.locationName) &&
    isValidNullableString(record.time)
  );
}

async function callGemini(
  promptText: string,
  options?: { jsonOutput?: boolean },
): Promise<GeminiResult<string>> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!apiKey || apiKey.trim().length === 0) {
    return {
      ok: false,
      data: null,
      error: 'Gemini API key is not configured (VITE_GEMINI_API_KEY).',
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const generationConfig: Record<string, unknown> = {
    temperature: GEMINI_TEMPERATURE,
  };
  if (options?.jsonOutput) {
    generationConfig.responseMimeType = 'application/json';
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: promptText }],
          },
        ],
        generationConfig,
      }),
    });

    const payload = (await response.json()) as GeminiApiResponse;

    if (!response.ok) {
      return {
        ok: false,
        data: null,
        error:
          payload.error?.message ??
          `Gemini request failed with status ${response.status}.`,
      };
    }

    const text = payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim();

    if (!text) {
      return {
        ok: false,
        data: null,
        error: 'Gemini returned an empty response. Please try again.',
      };
    }

    return { ok: true, data: text, error: null };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error:
        err instanceof Error
          ? `Unable to reach Gemini service: ${err.message}`
          : 'Unable to reach Gemini service right now.',
    };
  }
}

export async function explainDelay(
  shipment: Shipment,
  options?: { forceRefresh?: boolean },
): Promise<GeminiResult<string>> {
  try {
    if (!options?.forceRefresh && shipment.aiExplanation.trim().length > 0) {
      return { ok: true, data: shipment.aiExplanation, error: null };
    }

    const prompt = fillTemplate(EXPLAIN_DELAY_PROMPT, {
      status: shipment.status,
      trackingId: shipment.trackingId,
      origin: shipment.origin.name,
      destination: shipment.destination.name,
      carrier: shipment.carrier,
      riskReason: shipment.riskReason,
      promisedDate: shipment.promisedDate,
      eta: shipment.eta,
    });

    const result = await callGemini(prompt);
    if (!result.ok) {
      return result;
    }

    if (shipment.id) {
      try {
        await updateDoc(doc(db, 'shipments', shipment.id), {
          aiExplanation: result.data,
        });
      } catch {
        // Keep returning the generated explanation even if caching fails
      }
    }

    return result;
  } catch (err) {
    return {
      ok: false,
      data: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to generate delay explanation.',
    };
  }
}

export async function parseUpdateText(
  text: string,
  todayDate: string = getTodayIstDate(),
): Promise<GeminiResult<ParsedMilestone>> {
  try {
    const trimmed = text.trim();
    if (!trimmed) {
      return {
        ok: false,
        data: null,
        error: 'Please enter an update message to parse.',
      };
    }

    const prompt = fillTemplate(PARSE_UPDATE_TEXT_PROMPT, {
      todayDate,
      message: trimmed,
    });

    const result = await callGemini(prompt, { jsonOutput: true });
    if (!result.ok) {
      return result;
    }

    const cleaned = stripCodeFences(result.data);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return {
        ok: false,
        data: null,
        error: 'Could not parse AI response as valid JSON.',
      };
    }

    if (!validateParsedMilestone(parsed)) {
      return {
        ok: false,
        data: null,
        error:
          'Parsed JSON did not contain valid name, locationName, and time keys.',
      };
    }

    return {
      ok: true,
      data: {
        name: parsed.name,
        locationName: parsed.locationName,
        time: parsed.time,
      },
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to parse update message.',
    };
  }
}

export async function draftCustomerMessage(
  shipment: Shipment,
): Promise<GeminiResult<string>> {
  try {
    const prompt = fillTemplate(DRAFT_CUSTOMER_MESSAGE_PROMPT, {
      trackingId: shipment.trackingId,
      promisedDate: shipment.promisedDate,
      eta: shipment.eta,
      riskReason: shipment.riskReason,
    });

    return await callGemini(prompt);
  } catch (err) {
    return {
      ok: false,
      data: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to draft customer message.',
    };
  }
}

export async function askFleet(
  question: string,
  shipments: Shipment[],
): Promise<GeminiResult<string>> {
  try {
    const trimmed = question.trim();
    if (!trimmed) {
      return {
        ok: false,
        data: null,
        error: 'Please enter a question about your shipments.',
      };
    }

    const compactShipments = shipments.map((s) => ({
      trackingId: s.trackingId,
      reference: s.reference,
      origin: s.origin.name,
      destination: s.destination.name,
      carrier: s.carrier,
      supplier: s.supplier,
      promisedDate: s.promisedDate,
      status: s.status,
      stalled: s.stalled,
      eta: s.eta,
      slipMinutes: s.slipMinutes,
      riskReason: s.riskReason,
      dataSource: s.dataSource,
    }));

    const prompt = fillTemplate(ASK_FLEET_PROMPT, {
      question: trimmed,
      shipmentsJson: JSON.stringify(compactShipments),
    });

    return await callGemini(prompt);
  } catch (err) {
    return {
      ok: false,
      data: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to answer fleet question.',
    };
  }
}
