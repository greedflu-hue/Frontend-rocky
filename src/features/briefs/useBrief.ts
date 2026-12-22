import { useCallback, useEffect, useRef, useState } from 'react';
import { api, post } from '../../api';
import { errorMessage } from '../../lib/presentation';
import { changedKeys, stillUnsaved, type Brief, type BriefData } from './brief';

const LOOK_AGAIN = 3000, SAVE_AFTER = 700, MARK_FOR = 4000;

/** One brief kept in step with the server: typing is saved by itself, and the other side's changes appear within seconds. */
// shortcut: asks the server every 3 seconds, move to WebSockets if hundreds of briefs are open at once
export function useBrief(id: number) {
  const [brief, setBrief] = useState<Brief>();
  const [typing, setTyping] = useState<BriefData>({});
  const [marked, setMarked] = useState<string[]>([]);
  const [failure, setFailure] = useState('');
  const [saveError, setSaveError] = useState('');
  const latest = useRef<Brief>(undefined);
  const unsaved = useRef<BriefData>({});
  const saving = useRef<Promise<boolean>>(undefined);

  const show = useCallback((next: Brief) => {
    const before = latest.current;
    if (before && next.version < before.version) return; // an older answer that arrived late
    latest.current = next;
    setBrief(next);
    return before;
  }, []);

  useEffect(() => {
    let live = true, clear = 0;
    const look = async () => {
      if (document.hidden && latest.current) return;
      try {
        const next = await api<Brief | { unchanged: true }>(`content/briefs/${id}/${latest.current ? `?tag=${latest.current.tag}` : ''}`);
        if (!live) return;
        setFailure('');
        if ('unchanged' in next) return;
        const before = show(next);
        const keys = before ? changedKeys(before.data, next.data, unsaved.current) : [];
        if (!keys.length) return;
        setMarked(keys);
        window.clearTimeout(clear);
        clear = window.setTimeout(() => setMarked([]), MARK_FOR);
      } catch (reason) {
        if (!live) return;
        setFailure(errorMessage(reason));
        if (reason instanceof Error && 'gone' in reason) { // cancelled while open: nothing here can be used any more
          unsaved.current = {};
          setTyping({});
          setBrief(undefined);
          window.clearInterval(timer);
        }
      }
    };
    const timer = window.setInterval(() => void look(), LOOK_AGAIN);
    void look();
    const onShow = () => { if (!document.hidden) void look(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { live = false; window.clearInterval(timer); window.clearTimeout(clear); document.removeEventListener('visibilitychange', onShow); };
  }, [id, show]);

  /** Sends what was typed; false when the server refused it. One request at a time, so an older one cannot land last. */
  const flush = useCallback(async (): Promise<boolean> => {
    while (saving.current) await saving.current;
    const sent = unsaved.current;
    if (!Object.keys(sent).length) return true;
    saving.current = post<Brief>(`content/briefs/${id}/`, sent).then((next) => {
      unsaved.current = stillUnsaved(unsaved.current, sent);
      show(next);
      setTyping(unsaved.current);
      setSaveError('');
      return true;
    }, (reason) => { setSaveError(errorMessage(reason)); return false; }).finally(() => { saving.current = undefined; });
    return saving.current;
  }, [id, show]);

  useEffect(() => {
    if (!Object.keys(typing).length) return;
    const timer = window.setTimeout(() => void flush(), SAVE_AFTER);
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => { window.clearTimeout(timer); window.removeEventListener('beforeunload', warn); };
  }, [typing, flush]);
  useEffect(() => () => { void flush(); }, [flush]); // leaving the page keeps the last words

  const edit = (key: string, value: string | string[]) => {
    unsaved.current = { ...unsaved.current, [key]: value };
    setTyping(unsaved.current);
  };
  return { brief, data: { ...brief?.data, ...typing } as BriefData, dirty: Object.keys(typing).length > 0, marked, failure, saveError, edit, flush, show };
}
