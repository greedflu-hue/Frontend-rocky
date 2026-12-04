import type { ReactNode } from 'react';

export function Notice({ tone = 'error', children }: { tone?: 'error' | 'warn' | 'ok'; children: ReactNode }) {
  return <div className={`alert alert--${tone} cmp-notice`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
}
