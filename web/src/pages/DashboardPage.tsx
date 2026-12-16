import { Link } from 'react-router-dom';

const statusLegend = [
  { label: 'ON_TIME', classes: 'bg-emerald-100 text-emerald-800' },
  { label: 'AT_RISK', classes: 'bg-amber-100 text-amber-800' },
  { label: 'DELAYED', classes: 'bg-red-100 text-red-800' },
  { label: 'DELIVERED', classes: 'bg-blue-100 text-blue-800' },
  { label: 'STALLED', classes: 'bg-slate-200 text-slate-700' },
];

export function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Overview of active shipments, delay risks, and estimated arrivals.
          </p>
        </div>
        <Link
          to="/shipments/new"
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700"
        >
          + Register Shipment
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Shipment List Placeholder
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Firestore shipments, risk badges, and search/filter controls will render here.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {statusLegend.map((item) => (
            <span
              key={item.label}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${item.classes}`}
            >
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
