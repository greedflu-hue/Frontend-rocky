import type { ReactNode } from 'react';

export function Alert({ children, id, className = 'mb-3.5' }: {
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <p id={id} className={`rounded border-l-[3px] border-danger bg-error-surface px-4 py-[.7rem] text-error-ink wrap-anywhere ${className}`} role="alert">
      {children}
    </p>
  );
}
