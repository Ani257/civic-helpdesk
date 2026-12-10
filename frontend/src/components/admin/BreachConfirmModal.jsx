import { Zap, Loader2, X } from 'lucide-react';

export default function BreachConfirmModal({ ticket, loading, onCancel, onConfirm }) {
  if (!ticket) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="breach-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Zap className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 id="breach-modal-title" className="text-sm font-extrabold text-amber-950">
              Simulate SLA Breach
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          <p className="text-sm text-slate-700 leading-relaxed">
            This will set the SLA deadline for{' '}
            <code className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
              {ticket.ticket_id}
            </code>{' '}
            to 1 minute in the past and immediately trigger SLA escalation.
          </p>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600 space-y-1">
            <div>
              Current Officer: <strong className="text-slate-900">{ticket.assigned_officer_role}</strong> (Level {ticket.escalation_level})
            </div>
            <div>
              Department: <strong className="text-slate-900">{ticket.department}</strong> · Status: <strong className="text-slate-900">{ticket.status}</strong>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white shadow-sm disabled:opacity-60 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Simulating...</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Confirm Breach & Escalate</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
