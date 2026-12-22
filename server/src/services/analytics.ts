import { db } from '../db/index.js';
import { CATEGORIES, STATUSES } from '../types.js';

type Count = { label: string; count: number };

/** Adds zero rows so every category and status always appears, in a fixed order. */
const withZeros = (labels: readonly string[], rows: Count[]): Count[] =>
  labels.map((label) => ({ label, count: rows.find((r) => r.label === label)?.count ?? 0 }));

export function getAnalytics() {
  const by = (column: 'category' | 'status') =>
    db.prepare(`SELECT ${column} AS label, COUNT(*) AS count FROM complaints GROUP BY ${column}`).all() as Count[];

  const byDepartment = db
    .prepare(
      `SELECT d.name AS label, COUNT(c.id) AS count FROM departments d
       LEFT JOIN complaints c ON c.department_id = d.id GROUP BY d.id ORDER BY count DESC, d.name`,
    )
    .all() as Count[];

  const perMonth = (column: 'created_at' | 'closed_at', condition: string) =>
    new Map(
      (
        db
          .prepare(`SELECT substr(${column}, 1, 7) AS label, COUNT(*) AS count FROM complaints WHERE ${condition} GROUP BY label`)
          .all() as Count[]
      ).map((r) => [r.label, r.count]),
    );
  const submitted = perMonth('created_at', '1=1');
  const resolved = perMonth('closed_at', "status = 'Resolved'");
  const now = new Date();
  const trend = Array.from({ length: 6 }, (_, i) => {
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)).toISOString().slice(0, 7);
    return { month, submitted: submitted.get(month) ?? 0, resolved: resolved.get(month) ?? 0 };
  });

  return {
    byCategory: withZeros(CATEGORIES, by('category')),
    byStatus: withZeros(STATUSES, by('status')),
    byDepartment,
    trend,
  };
}
