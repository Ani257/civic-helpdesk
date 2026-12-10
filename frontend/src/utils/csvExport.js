const CSV_COLUMNS = [
  'ticket_id',
  'original_text',
  'english_summary',
  'detected_language',
  'location_area',
  'department',
  'urgency_code',
  'urgency_label',
  'status',
  'assigned_officer_role',
  'is_duplicate',
  'duplicate_of',
  'escalated',
  'created_at',
  'resolved_at',
];

function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildComplaintsCsv(complaints) {
  const header = CSV_COLUMNS.join(',');
  const rows = complaints.map((ticket) =>
    CSV_COLUMNS.map((col) => escapeCsvCell(ticket[col])).join(',')
  );
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

export function getTodayCsvFilename() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `civic-complaints-${year}-${month}-${day}.csv`;
}

export function downloadComplaintsCsv(complaints) {
  if (!Array.isArray(complaints) || complaints.length === 0) {
    return { exported: false, count: 0 };
  }
  const csvContent = buildComplaintsCsv(complaints);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const filename = getTodayCsvFilename();

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { exported: true, count: complaints.length, filename };
}
