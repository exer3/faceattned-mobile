import type { AttendanceRecord } from '@/types';

/** Quote a CSV field if it contains a comma, quote, or newline. */
function escapeField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Build a CSV string for a session's attendance. Pure function so it can be
 * unit-tested; the caller writes it to disk and shares it.
 */
export function attendanceToCsv(
  records: readonly AttendanceRecord[],
  meta: { className: string; date: string },
): string {
  const header = ['Class', 'Date', 'Student', 'Status', 'Matched At'];
  const lines = records.map((r) =>
    [
      meta.className,
      meta.date,
      r.fullName,
      r.status,
      r.matchedAt ?? '',
    ]
      .map((f) => escapeField(String(f)))
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}
