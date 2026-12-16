import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** A short confirmation at the bottom of the screen that leaves on its own. */
export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => close.current(), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);
  return <div role="status">
    {message && <div className="sv-toast"><span>{message}</span>
      <button type="button" aria-label="ปิดข้อความ" onClick={onClose}><X size={16} aria-hidden="true" /></button></div>}
  </div>;
}
