import { Link } from 'react-router-dom';
import { CopyCheck, ArrowUpRight } from 'lucide-react';

export function DuplicateWarning({ is_duplicate, duplicate_of }) {
  if (!is_duplicate || !duplicate_of) {
    return null;
  }

  return (
    <div
      className="rounded-xl bg-amber-50 border border-amber-200/90 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      role="status"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          <CopyCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-bold text-amber-900">Linked to Existing Master Ticket</p>
          <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
            A similar active complaint was already reported in this area. Your report is recorded and linked to{' '}
            <span className="font-mono font-semibold">{duplicate_of}</span> to accelerate resolution.
          </p>
        </div>
      </div>
      <Link
        to={`/track?id=${encodeURIComponent(duplicate_of)}`}
        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap transition-colors shrink-0"
      >
        <span>View {duplicate_of}</span>
        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

export default DuplicateWarning;
