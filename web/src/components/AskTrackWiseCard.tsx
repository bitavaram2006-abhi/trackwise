import { useState } from 'react';
import type { FormEvent } from 'react';
import { askFleet } from '../lib/gemini';
import type { Shipment } from '../lib/types';

const SAMPLE_QUESTIONS = [
  'Which shipments are delayed or at risk?',
  'Are any shipments stalled right now?',
  'Which carrier has delayed shipments?',
];

export function AskTrackWiseCard({ shipments }: { shipments: Shipment[] }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const runAsk = async (promptQuestion: string) => {
    const trimmed = promptQuestion.trim();
    if (!trimmed) {
      setError('Please enter a question about your shipments.');
      return;
    }

    setLoading(true);
    setError(null);
    const result = await askFleet(trimmed, shipments);
    setLoading(false);

    if (result.ok) {
      setAnswer(result.data);
    } else {
      setAnswer(null);
      setError(result.error);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAsk(question);
  };

  return (
    <div className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-[#1B1B24]">
            Ask TrackWise
          </h2>
          <p className="text-xs text-[#777587]">
            Ask natural-language questions over your current shipment fleet.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQuestion(sample);
                void runAsk(sample);
              }}
              disabled={loading || shipments.length === 0}
              className="rounded-full border border-[#E4E1EE] bg-[#FCF8FF] px-2.5 py-1 text-[11px] font-medium text-[#464555] transition-colors hover:bg-[#E2DFFF]/60 hover:text-[#3525CD] disabled:opacity-50"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-3 flex flex-col gap-2.5 sm:flex-row"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about delayed shipments, ETAs, carriers, or stalled routes..."
          aria-label="Ask TrackWise"
          className="flex-1 rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] placeholder:text-[#777587] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || shipments.length === 0}
          className="inline-flex items-center justify-center rounded-xl bg-[#3525CD] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Asking...' : 'Ask TrackWise'}
        </button>
      </form>

      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {answer && (
        <div className="mt-3 rounded-xl border border-indigo-200/80 bg-[#F5F2FF]/70 px-4 py-3 text-sm leading-relaxed text-[#1B1B24]">
          <p className="whitespace-pre-line">{answer}</p>
        </div>
      )}
    </div>
  );
}
