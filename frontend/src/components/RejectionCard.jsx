import { XCircle, AlertTriangle, RefreshCw } from 'lucide-react'

export function RejectionCard({ reason, message, onRetry }) {
  return (
    <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg w-full p-4 my-4" role="alert">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-red-100">
          <XCircle className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <p className="font-medium">Complaint Not Accepted</p>
          {reason && (
            <p className="mt-1 text-sm">{reason}</p>
          )}
          {message && (
            <p className="mt-2 text-sm opacity-90">{message}</p>
          )}
          <button
            onClick={onRetry}
            type="button"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-red-700 hover:text-red-800 underline focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 rounded"
            aria-label="Try submitting again"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try Again
          </button>
        </div>
      </div>
    </div>
  )
}