import { AlertTriangle, Link } from 'lucide-react'

export function DuplicateWarning({ is_duplicate, duplicate_of }) {
  if (!is_duplicate || !duplicate_of) {
    return null
  }

  return (
    <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg w-full p-4 my-4" role="alert">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0 text-red-500" aria-hidden="true" />
        <div>
          <p className="font-medium">Duplicate Complaint</p>
          <p className="text-sm mt-1">
            This complaint appears to be a duplicate of <a
              href={`/track/${duplicate_of}`}
              className="text-red-600 underline hover:text-red-700"
            >Ticket {duplicate_of}</a>{' '}
            submitted with the same location and similar description.
          </p>
        </div>
      </div>
    </div>
  )
}