import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useSettings } from '../context/useSettings';

export function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const { allowGoogleSignIn, requireLogin } = useSettings();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';

  if (!loading && user) {
    return <Navigate to={from} replace />;
  }

  const handleGoogleLogin = async () => {
    if (!allowGoogleSignIn) return;
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      navigate(from, { replace: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F2FF] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E1EE] bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3525CD] text-base font-bold text-white">
            TW
          </span>
          <div>
            <h1 className="text-xl font-semibold text-[#1B1B24]">TrackWise</h1>
            <p className="text-sm text-[#777587]">
              Shipment Tracking &amp; Delay Management
            </p>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-[#464555]">
          Sign in with your Google account to register shipments, record milestones, and
          monitor delivery risk.
        </p>

        {!allowGoogleSignIn && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E]">
            Google Sign-In is currently disabled in Settings.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading || submitting || !allowGoogleSignIn}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#C7C4D8] bg-white px-4 py-3 text-sm font-medium text-[#1B1B24] shadow-2xs transition-colors hover:bg-[#F5F2FF] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          {submitting ? 'Signing in...' : 'Continue with Google'}
        </button>

        {!requireLogin && (
          <Link
            to="/"
            className="mt-3 flex w-full items-center justify-center rounded-xl bg-[#3525CD] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4F46E5]"
          >
            Continue to Dashboard (Guest Access Enabled)
          </Link>
        )}

        <div className="mt-6 border-t border-[#E4E1EE] pt-5 text-center text-xs text-[#777587]">
          Have a tracking link?{' '}
          <Link
            to="/track/TW-1001"
            className="font-medium text-[#3525CD] hover:underline"
          >
            View public tracking page
          </Link>
        </div>
      </div>
    </div>
  );
}
