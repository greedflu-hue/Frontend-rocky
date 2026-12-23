import { useEffect, useRef, useState } from 'react';
import { openStage, useStage } from './useStage';
import '../../styles/sugar.css';

/** One product in 3D that turns when dragged; nothing without WebGL. */
export function ProductViewer({ model, name }: { model: string; name: string }) {
  const { host, controls, state } = useStage('viewer', () => ({ ids: [model] }));
  const shown = useRef(model);
  useEffect(() => { if (shown.current !== model) { shown.current = model; controls.current?.swap(model); } }, [controls, model]);
  if (state === 'failed') return null;
  return <><div ref={host} className="sugar-stage" role="img" aria-label={`โมเดล 3D ของ ${name}`} />
    <p className="brand-hero__tip">{model.startsWith('plain|') ? 'หุ่นจำลอง ไม่ใช่สินค้าจริง · ' : ''}ลากเพื่อหมุนดู</p></>;
}

/** Each picture is drawn once per visit to the site. */
const drawn: Record<string, string> = {};

/** Small pictures of the models, by id, filled in as they are drawn. */
export function useShots(ids: string[]): Record<string, string> {
  const [shots, setShots] = useState(() => ({ ...drawn }));
  const key = ids.join('\n');
  useEffect(() => {
    setShots({ ...drawn });
    const missing = key.split('\n').filter((id) => id && !drawn[id]);
    if (!missing.length) return;
    let left = false, stops: (() => void)[] = [];
    void openStage().then((stage) => { if (!left) stops = missing.map((id) => stage.packshot(id, (url) => { drawn[id] = url; setShots({ ...drawn }); })); }, () => {});
    return () => { left = true; stops.forEach((stop) => stop()); };
  }, [key]);
  return shots;
}
