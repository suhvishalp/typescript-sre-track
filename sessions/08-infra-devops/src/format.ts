// Given (not part of the lab): print a plan the way `terraform plan` does.
import type { Plan } from './reconcile.js';

export function formatPlan(plan: Plan): string {
  if (plan.changes.length === 0) {
    return 'No changes. Actual state matches the desired state.';
  }
  const lines = plan.changes.map((change) => {
    if (change.action === 'create') return `  + create ${change.name}`;
    if (change.action === 'delete') return `  - delete ${change.name}`;
    const diffs = change.fields.map(
      (field) =>
        `${field}: ${String(change.from[field])} -> ${String(change.to[field])}`,
    );
    return `  ~ update ${change.name} (${diffs.join(', ')})`;
  });
  const count = (action: string) =>
    plan.changes.filter((c) => c.action === action).length;
  lines.push(
    `Plan: ${count('create')} to create, ${count('update')} to update, ${count('delete')} to delete, ${plan.unchanged.length} unchanged.`,
  );
  return lines.join('\n');
}
