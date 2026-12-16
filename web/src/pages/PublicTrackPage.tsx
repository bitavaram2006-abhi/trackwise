import { Link, useParams } from 'react-router-dom';

export function PublicTrackPage() {
  const { trackingId } = useParams<{ trackingId: string }>();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              TW
            </span>
            <span className="text-lg font-semibold text-slate-900">TrackWise</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Public Tracking
            </span>
          </div>
          <Link
            to="/login"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            Team Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Tracking ID
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            {trackingId}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Read-only public status view (no login required). Displays milestone-based
            position (not live GPS).
          </p>
        </div>
      </main>
    </div>
  );
}
