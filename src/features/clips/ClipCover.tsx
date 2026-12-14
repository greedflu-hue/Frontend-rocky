import { useEffect, useState } from 'react';
import { Clapperboard } from 'lucide-react';
import type { Observation } from '../../api';

export function ClipCover({ item, className = 'clip-card__cover' }: { item: Observation; className?: string }) {
  const url = item.fields.find((field) => /video|วิดีโอ/i.test(field.label))?.image_urls[0];
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  return <span className={className}>
    {url && !broken
      ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      : <Clapperboard size={30} aria-hidden="true" />}
  </span>;
}
