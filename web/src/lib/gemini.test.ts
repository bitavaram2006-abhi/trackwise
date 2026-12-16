import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  askFleet,
  draftCustomerMessage,
  explainDelay,
  parseUpdateText,
  stripCodeFences,
} from './gemini';
import { fillTemplate } from './prompts';
import type { Shipment } from './types';

function makeShipment(overrides?: Partial<Shipment>): Shipment {
  return {
    id: 'ship-1',
    trackingId: 'TW-1001',
    reference: 'PO-2041',
    origin: { name: 'Hyderabad', lat: 17.385, lng: 78.4867 },
    destination: { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
    carrier: 'Delhivery',
    supplier: 'Deccan Pharma',
    customerEmail: 'demo@example.com',
    promisedDate: '2026-12-17T18:00:00+05:30',
    createdAt: '2026-12-16T08:00:00+05:30',
    plannedMilestones: [],
    status: 'AT_RISK',
    stalled: false,
    eta: '2026-12-17T17:30:00+05:30',
    slipMinutes: 120,
    riskReason: 'At risk with +120 min slip.',
    aiExplanation: '',
    dataSource: 'manual',
    ...overrides,
  };
}

describe('prompts & gemini helpers', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('replaces all {{placeholders}} in fillTemplate', () => {
    const out = fillTemplate('Hello {{name}}, status={{status}}, {{name}}!', {
      name: 'TW-1',
      status: 'DELAYED',
    });
    expect(out).toBe('Hello TW-1, status=DELAYED, TW-1!');
  });

  it('strips markdown code fences from JSON responses', () => {
    expect(stripCodeFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripCodeFences('```\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripCodeFences('{"a":1}')).toBe('{"a":1}');
  });

  it('returns cached aiExplanation without calling Gemini API', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const shipment = makeShipment({
      aiExplanation: 'Cached explanation from Firestore.',
    });
    const result = await explainDelay(shipment);

    expect(result).toEqual({
      ok: true,
      data: 'Cached explanation from Firestore.',
      error: null,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('parses fenced JSON from parseUpdateText and validates keys', async () => {
    vi.stubEnv('VITE_GEMINI_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '```json\n{"name":"Arrived transit hub","locationName":"Raipur hub","time":"2026-12-16T18:00:00+05:30"}\n```',
                  },
                ],
              },
            },
          ],
        }),
      }),
    );

    const result = await parseUpdateText(
      'Truck crossed Nagpur, will reach Raipur hub by 6pm',
      '2026-12-16',
    );

    expect(result).toEqual({
      ok: true,
      data: {
        name: 'Arrived transit hub',
        locationName: 'Raipur hub',
        time: '2026-12-16T18:00:00+05:30',
      },
      error: null,
    });
  });

  it('returns friendly error when parseUpdateText receives missing keys', async () => {
    vi.stubEnv('VITE_GEMINI_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '{"name":"Only name"}' }] } }],
        }),
      }),
    );

    const result = await parseUpdateText('Some update');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('name, locationName, and time');
  });

  it('returns friendly error instead of throwing when API key is missing or fetch fails', async () => {
    vi.stubEnv('VITE_GEMINI_API_KEY', '');
    const draftMissingKey = await draftCustomerMessage(makeShipment());
    expect(draftMissingKey.ok).toBe(false);
    expect(draftMissingKey.error).toContain('VITE_GEMINI_API_KEY');

    vi.stubEnv('VITE_GEMINI_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));
    const fleetError = await askFleet('Which shipments are late?', [makeShipment()]);
    expect(fleetError.ok).toBe(false);
    expect(fleetError.error).toContain('Network down');
  });
});
