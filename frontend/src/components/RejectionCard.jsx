import { AlertTriangle, RotateCcw } from 'lucide-react';

export function RejectionCard({ reason, message, onDismiss }) {
  return (
    <div
      className="rounded-2xl bg-rose-50 border border-rose-200 p-5 shadow-sm animate-fade-in"
      role="alert"
    >
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-rose-900">Submission Not Accepted as a Civic Complaint</h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700 border border-rose-200">
              AI Gatekeeper
            </span>
          </div>
          {reason && (
            <p className="mt-1.5 text-sm font-medium text-rose-800">{reason}</p>
          )}
          {message && (
            <p className="mt-1 text-xs text-rose-700/90 leading-relaxed">{message}</p>
          )}
          <div className="mt-3 flex items-center gap-3">
            <p className="text-xs text-rose-700">
              Your text has been preserved below so you can edit and resubmit.
            </p>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:text-rose-900 underline shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Dismiss
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default RejectionCard;
