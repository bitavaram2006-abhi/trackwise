import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useSettings } from '../context/useSettings';

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? 'bg-[#3525CD]' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function SettingsPage() {
  const { user, signInWithGoogle, logout } = useAuth();
  const {
    darkMode,
    setDarkMode,
    requireLogin,
    setRequireLogin,
    allowGoogleSignIn,
    setAllowGoogleSignIn,
  } = useSettings();
  const [authActionError, setAuthActionError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const handleSignIn = async () => {
    setAuthActionError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthActionError(
        err instanceof Error ? err.message : 'Unable to sign in with Google.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthActionError(null);
    setAuthBusy(true);
    try {
      await logout();
    } catch (err) {
      setAuthActionError(
        err instanceof Error ? err.message : 'Unable to sign out.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1B1B24]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#464555]">
          Manage appearance (dark mode) and login access controls for TrackWise.
        </p>
      </div>

      {/* Appearance */}
      <section className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
        <div className="border-b border-[#E4E1EE] pb-4">
          <h2 className="text-lg font-semibold text-[#1B1B24]">Appearance</h2>
          <p className="mt-0.5 text-xs text-[#777587]">
            Switch between Light and Dark Control Tower themes.
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#1B1B24]">Dark mode</p>
            <p className="text-xs text-[#777587]">
              Currently using {darkMode ? 'Dark theme' : 'Light theme'}. Saved
              automatically in this browser.
            </p>
          </div>
          <ToggleSwitch
            checked={darkMode}
            onChange={setDarkMode}
            label="Toggle dark mode"
          />
        </div>
      </section>

      {/* Login & Access Control */}
      <section className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
        <div className="border-b border-[#E4E1EE] pb-4">
          <h2 className="text-lg font-semibold text-[#1B1B24]">
            Login &amp; Access Control
          </h2>
          <p className="mt-0.5 text-xs text-[#777587]">
            Control authentication enforcement for operations routes. Public
            tracking links (/track/:trackingId) always remain accessible without login.
          </p>
        </div>

        <div className="mt-4 divide-y divide-[#E4E1EE]">
          <div className="flex items-center justify-between gap-4 pb-4">
            <div>
              <p className="text-sm font-semibold text-[#1B1B24]">
                Require login for Control Tower
              </p>
              <p className="text-xs text-[#777587]">
                {requireLogin
                  ? 'Protected routes require a signed-in Google account.'
                  : 'Guest demo mode active: dashboard, shipments, and analytics are accessible without login.'}
              </p>
            </div>
            <ToggleSwitch
              checked={requireLogin}
              onChange={setRequireLogin}
              label="Require login for Control Tower"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-4">
            <div>
              <p className="text-sm font-semibold text-[#1B1B24]">
                Allow Google Sign-In
              </p>
              <p className="text-xs text-[#777587]">
                {allowGoogleSignIn
                  ? 'Users can sign in with Google on the /login page.'
                  : 'Google Sign-In is disabled on /login.'}
              </p>
            </div>
            <ToggleSwitch
              checked={allowGoogleSignIn}
              onChange={setAllowGoogleSignIn}
              label="Allow Google Sign-In"
            />
          </div>
        </div>

        {/* Active session box */}
        <div className="mt-5 rounded-xl border border-[#E4E1EE] bg-[#FCF8FF] p-4">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#777587] uppercase">
                Current Session
              </p>
              {user ? (
                <div className="mt-1">
                  <p className="text-sm font-semibold text-[#1B1B24]">
                    {user.displayName ?? 'Authenticated User'}
                  </p>
                  <p className="text-xs text-[#777587]">{user.email}</p>
                </div>
              ) : (
                <div className="mt-1">
                  <p className="text-sm font-semibold text-[#1B1B24]">
                    Not signed in (Guest session)
                  </p>
                  <p className="text-xs text-[#777587]">
                    Sign in with Google or manage demo access above.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {user ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignOut()}
                  className="rounded-xl border border-[#C7C4D8] bg-white px-4 py-2 text-xs font-semibold text-[#1B1B24] hover:bg-[#F5F2FF] disabled:opacity-60"
                >
                  {authBusy ? 'Signing out...' : 'Sign out'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy || !allowGoogleSignIn}
                  onClick={() => void handleSignIn()}
                  className="rounded-xl bg-[#3525CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {authBusy ? 'Signing in...' : 'Sign in with Google'}
                </button>
              )}
              <Link
                to="/login"
                className="rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2 text-xs font-medium text-[#464555] hover:bg-[#F5F2FF]"
              >
                Open /login
              </Link>
            </div>
          </div>

          {authActionError && (
            <p className="mt-3 text-xs text-[#991B1B]">{authActionError}</p>
          )}
        </div>
      </section>
    </div>
  );
}
