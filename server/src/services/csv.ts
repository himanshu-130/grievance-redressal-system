import type { ComplaintRow } from '../types.js';
import { slaState } from './complaints.js';

function cell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  // Stops spreadsheets from running user-supplied text as a formula.
  if (typeof value === 'string' && /^\s*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function complaintsToCsv(rows: ComplaintRow[]): string {
  const header = [
    'Tracking ID', 'Title', 'Category', 'Priority', 'Status', 'Department', 'Student', 'Student Email',
    'SLA', 'Submitted', 'Due', 'Closed', 'Rating', 'Feedback',
  ];
  const lines = rows.map((c) =>
    [
      c.tracking_id, c.title, c.category, c.priority, c.status, c.department_name, c.student_name, c.student_email,
      slaState(c).replace('_', ' '), c.created_at, c.due_at, c.closed_at, c.rating, c.feedback,
    ].map(cell).join(','),
  );
  // The BOM makes Excel read the file as UTF-8.
  return `\uFEFF${[header.join(','), ...lines].join('\r\n')}\r\n`;
}
