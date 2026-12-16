import { Link, useParams } from 'react-router-dom';

export function ShipmentDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Shipment {id}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Timeline, milestone-based route map, and AI delay explanation.
          </p>
        </div>
        <Link
          to={`/track/${id ?? ''}`}
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Open Public Track Link
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">
            Milestone Timeline
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Planned vs. actual milestones for shipment <code className="font-mono">{id}</code>.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            AI Delay Summary
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Plain-language risk explanation and suggested actions will appear here.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Route Map</h2>
        <p className="mt-2 text-sm text-slate-600">
          Leaflet map placeholder — milestone-based position (not live GPS).
        </p>
      </div>
    </div>
  );
}
