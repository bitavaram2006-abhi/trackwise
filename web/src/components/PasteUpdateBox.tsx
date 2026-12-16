import { useState } from 'react';
import { parseUpdateText } from '../lib/gemini';
import { addMilestone } from '../lib/shipments';
import type { ParsedMilestone, Shipment } from '../lib/types';
import {
  buildLocation,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../utils/formatters';

interface PasteUpdateBoxProps {
  shipment: Shipment;
  onSaved: () => Promise<void>;
  onClose: () => void;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function toLocalInputOrNow(isoOrNull: string | null): string {
  if (!isoOrNull) return toDateTimeLocalValue();
  const parsed = new Date(isoOrNull);
  return Number.isNaN(parsed.getTime())
    ? toDateTimeLocalValue()
    : toDateTimeLocalValue(parsed);
}

export function PasteUpdateBox({
  shipment,
  onSaved,
  onClose,
}: PasteUpdateBoxProps) {
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedMilestone | null>(null);

  // Editable confirmation fields
  const [confirmName, setConfirmName] = useState('');
  const [confirmLocation, setConfirmLocation] = useState('');
  const [confirmTime, setConfirmTime] = useState(() => toDateTimeLocalValue());
  const [saving, setSaving] = useState(false);

  const handleParse = async () => {
    setParseError(null);
    setParsed(null);
    setParsing(true);

    const result = await parseUpdateText(rawText);
    setParsing(false);

    if (!result.ok) {
      setParseError(result.error);
      return;
    }

    const data = result.data;
    setParsed(data);

    if (data.name === null && data.locationName === null && data.time === null) {
      setParseError(
        'No milestone details could be extracted from that text. Try including a checkpoint, location, and time.',
      );
      return;
    }

    setConfirmName(data.name ?? '');
    setConfirmLocation(data.locationName ?? '');
    setConfirmTime(toLocalInputOrNow(data.time));
  };

  const handleConfirmSave = async () => {
    if (!shipment.id) return;
    if (!confirmName.trim() || !confirmLocation.trim() || !confirmTime) {
      setParseError('Milestone name, location, and time are required to save.');
      return;
    }

    const matchedPlanned = shipment.plannedMilestones.find(
      (p) => normalize(p.name) === normalize(confirmName),
    );
    const actualIso = fromDateTimeLocalValue(confirmTime);

    setSaving(true);
    setParseError(null);
    try {
      await addMilestone(shipment.id, {
        name: confirmName.trim(),
        location: matchedPlanned?.location ?? buildLocation(confirmLocation),
        plannedTime: matchedPlanned?.plannedTime ?? actualIso,
        actualTime: actualIso,
        source: 'parsed',
        note: `Parsed from update: "${rawText.trim()}"`,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Failed to save parsed milestone.',
      );
    } finally {
      setSaving(false);
    }
  };

  const hasExtractedFields =
    parsed !== null &&
    (parsed.name !== null ||
      parsed.locationName !== null ||
      parsed.time !== null);

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-indigo-200 bg-[#F5F2FF]/60 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#1B1B24]">
          Paste carrier or driver update text
        </h3>
        <span className="text-xs font-medium text-[#3525CD]">
          source: parsed
        </span>
      </div>

      <textarea
        rows={3}
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder='e.g. "Truck crossed Nagpur, will reach Raipur hub by 6pm"'
        className="w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] placeholder:text-[#777587] focus:border-[#3525CD] focus:outline-none"
      />

      {parseError && (
        <div className="rounded-lg border border-red-200 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
          {parseError}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[#C7C4D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#464555] hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void handleParse()}
          disabled={parsing || !rawText.trim()}
          className="rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {parsing ? 'Parsing...' : 'Parse update'}
        </button>
      </div>

      {hasExtractedFields && (
        <div className="space-y-3 rounded-xl border border-[#E4E1EE] bg-white p-4">
          <p className="text-xs font-semibold text-[#1B1B24]">
            Confirm parsed milestone before saving
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-[11px] font-medium text-[#464555]">
                Milestone name
              </span>
              <input
                type="text"
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C7C4D8] px-2.5 py-1.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-[#464555]">
                Location
              </span>
              <input
                type="text"
                value={confirmLocation}
                onChange={(e) => setConfirmLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C7C4D8] px-2.5 py-1.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-[#464555]">
                Time
              </span>
              <input
                type="datetime-local"
                value={confirmTime}
                onChange={(e) => setConfirmTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C7C4D8] px-2.5 py-1.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setParsed(null)}
              className="rounded-lg border border-[#C7C4D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#464555] hover:bg-slate-50"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmSave()}
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Confirm & save milestone'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
