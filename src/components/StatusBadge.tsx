import { statusLabel } from '../lib/presentation';

const statusStyles: Record<string, string> = {
  stored: 'bg-sky-metrics text-link',
  complete: 'bg-sky-metrics text-link',
  failed: 'bg-error-surface text-error-ink',
  partial: 'bg-error-surface text-error-ink',
  retrying: 'bg-warning-surface text-warning-ink',
  waiting_login: 'bg-warning-surface text-warning-ink',
};

export function StatusBadge({ state }: { state: string }) {
  const tone = statusStyles[state] ?? 'bg-sky-panel text-muted';
  return (
    <span className={`status-badge inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[.77rem] font-bold whitespace-nowrap ${tone}`} data-state={state}>
      <i className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {statusLabel(state)}
    </span>
  );
}
