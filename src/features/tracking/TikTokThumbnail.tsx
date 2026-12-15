import { useState } from 'react';
import { Video } from 'lucide-react';

export function TikTokThumbnail({ src, alt, className, fallbackClassName = className }: {
  src: string; alt: string; className: string; fallbackClassName?: string;
}) {
  const [failedSrc, setFailedSrc] = useState('');
  if (!src || failedSrc === src) {
    return <div role="img" aria-label="ไม่มีภาพตัวอย่างจาก TikTok"
      className={`${fallbackClassName} grid place-items-center bg-sky-panel`}>
      <Video aria-hidden="true" className="h-8 w-8 text-sky-accent" />
    </div>;
  }
  return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer"
    onError={() => setFailedSrc(src)} className={className} />;
}
