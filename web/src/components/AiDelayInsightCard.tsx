import { useEffect, useState } from 'react';
import { draftCustomerMessage, explainDelay } from '../lib/gemini';
import type { Shipment } from '../lib/types';
import { formatSlipLabel } from '../utils/formatters';

export function AiDelayInsightCard({ shipment }: { shipment: Shipment }) {
  const [generatedText, setGeneratedText] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [manualLoading, setManualLoading] = useState(false);

  const [draftText, setDraftText] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const cachedExplanation = shipment.aiExplanation.trim();

  // Auto-generate explanation once when missing (cached in Firestore afterward)
  useEffect(() => {
    if (!shipment.id || cachedExplanation.length > 0) return;
    let active = true;

    void explainDelay(shipment).then((result) => {
      if (!active) return;
      if (result.ok) {
        setGeneratedText(result.data);
        setAiError(null);
      } else {
        setAiError(result.error);
      }
    });

    return () => {
      active = false;
    };
  }, [shipment, cachedExplanation]);

  const displayText = cachedExplanation || generatedText || '';
  const isInitialLoading =
    Boolean(shipment.id) &&
    cachedExplanation.length === 0 &&
    generatedText === null &&
    aiError === null;
  const aiLoading = manualLoading || isInitialLoading;

  const handleRefresh = async () => {
    setManualLoading(true);
    setAiError(null);
    const result = await explainDelay(shipment, { forceRefresh: true });
    setManualLoading(false);
    if (result.ok) {
      setGeneratedText(result.data);
    } else {
      setAiError(result.error);
    }
  };

  const handleDraftCustomerMessage = async () => {
    setDraftLoading(true);
    setDraftError(null);
    setCopied(false);
    const result = await draftCustomerMessage(shipment);
    setDraftLoading(false);

    if (result.ok) {
      setDraftText(result.data);
    } else {
      setDraftText(null);
      setDraftError(result.error);
    }
  };

  const handleCopyDraft = async () => {
    if (!draftText) return;
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setDraftError('Unable to copy to clipboard automatically.');
    }
  };

  return (
    <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E2DFFF] text-xs font-bold text-[#3525CD]">
            AI
          </span>
          <h2 className="text-base font-semibold text-[#1B1B24]">
            AI delay insight
          </h2>
        </div>
        <span className="rounded-md bg-[#E2DFFF]/70 px-2.5 py-0.5 text-xs font-semibold text-[#3525CD]">
          {formatSlipLabel(shipment.slipMinutes)}
        </span>
      </div>

      <div className="mt-4">
        {aiLoading ? (
          <div className="space-y-2 rounded-xl bg-[#F5F2FF] p-3.5 text-xs text-[#464555]">
            <p className="font-medium">Generating AI delay insight...</p>
          </div>
        ) : aiError ? (
          <div className="space-y-2 rounded-xl border border-red-200 bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]">
            <p>{aiError}</p>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="font-semibold underline hover:no-underline"
            >
              Retry insight
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm leading-relaxed whitespace-pre-line text-[#464555]">
              {displayText}
            </p>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="text-xs font-medium text-[#777587] hover:text-[#3525CD]"
            >
              Refresh explanation
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-[#E4E1EE] pt-4">
        <button
          type="button"
          onClick={() => void handleDraftCustomerMessage()}
          disabled={draftLoading}
          className="w-full rounded-xl bg-[#3525CD] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {draftLoading ? 'Drafting customer message...' : 'Draft customer message'}
        </button>

        {draftError && (
          <div className="mt-3 rounded-xl border border-red-200 bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
            {draftError}
          </div>
        )}

        {draftText && (
          <div className="mt-3 rounded-xl border border-[#E4E1EE] bg-[#FCF8FF] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#464555]">
                Customer message draft
              </span>
              <button
                type="button"
                onClick={() => void handleCopyDraft()}
                className="rounded-lg border border-[#C7C4D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#3525CD] transition-colors hover:bg-[#E2DFFF]/40"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-line text-[#1B1B24]">
              {draftText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
