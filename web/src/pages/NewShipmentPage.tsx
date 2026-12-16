import { Link } from 'react-router-dom';

export function NewShipmentPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">New Shipment</h1>
          <p className="mt-1 text-sm text-slate-600">
            Register a shipment with planned milestones and promised delivery date.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back to Dashboard
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <p className="text-sm text-slate-600">
          Shipment registration form placeholder (origin, destination, carrier,
          supplier, promisedDate, and planned milestones).
        </p>
      </div>
    </div>
  );
}
