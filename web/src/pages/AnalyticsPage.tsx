export function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          On-time delivery rates, carrier delays, and bottleneck trends.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Delay &amp; Carrier Metrics
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Recharts visualizations and fleet Q&amp;A will render here.
        </p>
      </div>
    </div>
  );
}
