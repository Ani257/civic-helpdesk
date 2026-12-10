import { Copy, CheckCircle } from 'lucide-react'

export function AISummaryCard({ summary, onCopy }) {
  const hasSummary = summary && summary.trim()

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 my-4">
      <div className="flex items-start gap-3">
        {hasSummary && (
          <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
        )}
        {!hasSummary && (
          <span className="w-4 h-4 text-gray-300 flex-shrink-0 mt-0.5" aria-hidden="true" />
        )}

        {hasSummary ? (
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm text-gray-700">English Summary</p>
            <p className="mt-1 text-sm text-gray-600 break-all">{summary}</p>
          </div>
        ) : (
          <p className="text-xs text-gray-400 italic">No AI summary available</p>
        )}

        {hasSummary && (
          <button
            onClick={onCopy}
            className="ml-3 text-xs text-saffron-500 hover:text-saffron-600 underline"
            aria-label="Copy summary to clipboard"
          >
            Copy
          </button>
        )}
      </div>
    </div>
  )
}