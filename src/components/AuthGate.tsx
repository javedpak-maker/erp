import { FileSpreadsheet, ShieldCheck } from 'lucide-react';

interface AuthGateProps {
  loading: boolean;
  error: string | null;
  onSignIn: () => void;
}

export function AuthGate({ loading, error, onSignIn }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              StyleIn Solutions
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in with your admin Google account to manage customer ledgers, PKR invoices, partial payments, and WhatsApp PDF billing from mobile or desktop.
            </p>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5 space-y-3 text-xs text-slate-600">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>Cloud-synced customer ledger & receivables accessible across devices</span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>Pre-loaded software services, PDF export, and free direct WhatsApp sharing</span>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={onSignIn}
          disabled={loading}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.47-1.56 4.3-5.27 4.3-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.19 14.69 3.3 12.17 3.3 7.12 3.3 3.03 7.39 3.03 12.47s4.09 9.17 9.14 9.17c5.27 0 8.77-3.71 8.77-8.94 0-.6-.06-1.06-.14-1.6z"
            />
          </svg>
          {loading ? 'Signing in...' : 'Sign in with Google'}
        </button>
      </div>
    </div>
  );
}
