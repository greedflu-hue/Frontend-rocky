import { useCallback, useEffect, useRef, useState } from 'react';
import { api, post } from '../../api';
import { errorMessage } from '../../lib/presentation';
import { changedKeys, stillUnsaved, worthSending, type Brief, type BriefData, type Refused } from './brief';

const LOOK_AGAIN = 3000, SAVE_AFTER = 700, MARK_FOR = 4000;

/** Has the server look at the KOL's channel, once for each link, so that the AI can fit the brief to it. `wait` ends when the look does.
 *  `watch` has the AI see its clips again, `write` keeps the team's own words about the KOL. */
export function useChannel(brief: Brief | undefined, show: (next: Brief) => unknown) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const looking = useRef<Promise<boolean>>(undefined);
  const asked = useRef('');
  const id = brief?.id;
  const send = useCallback((body?: { watch: true } | { style: string }) => {
    setFailure('');
    return post<Brief>(`content/briefs/${id}/channel/`, body).then((next) => { show(next); return true; }, (reason) => { setFailure(errorMessage(reason)); return false; });
  }, [id, show]);
  const read = useCallback(() => {
    setBusy(true);
    const look: Promise<boolean> = send().finally(() => { if (looking.current === look) { looking.current = undefined; setBusy(false); } });
    looking.current = look;
  }, [send]);
  const due = brief && !brief.item && brief.channel === null ? brief.kol_url : '';
  useEffect(() => {
    if (!due || asked.current === due) return;
    asked.current = due;
    read();
  }, [due, read]);
  return { busy, failure, read, watch: () => void send({ watch: true }), write: (style: string) => send({ style }), wait: async () => { await looking.current; } };
}

/** `refused`: the server took the rest, but some fields cannot stay as typed. */
export type Saved = 'saved' | 'refused' | 'failed';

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
  const refusedValues = useRef<BriefData>({});
  const [refused, setRefused] = useState<Refused>({});
  const saving = useRef<Promise<Saved>>(undefined);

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

  /** Sends what was typed. One request at a time, so an older one cannot land last. */
  const flush = useCallback(async (): Promise<Saved> => {
    while (saving.current) await saving.current;
    if (!Object.keys(unsaved.current).length) return 'saved';
    const sent = worthSending(unsaved.current, refusedValues.current);
    if (!Object.keys(sent).length) return 'refused';
    const settle = (why: Refused): Saved => {
      const taken = Object.fromEntries(Object.entries(sent).filter(([key]) => !(key in why)));
      refusedValues.current = Object.fromEntries(Object.keys(why).map((key) => [key, sent[key]]));
      unsaved.current = stillUnsaved(unsaved.current, taken);
      setRefused(why);
      setTyping(unsaved.current);
      setSaveError('');
      return Object.keys(why).length ? 'refused' : 'saved';
    };
    saving.current = post<Brief>(`content/briefs/${id}/`, sent).then((next) => {
      const result = settle(next.refused ?? {});
      show(next);
      return result;
    }, (reason): Saved => {
      if (reason instanceof Error && 'refused' in reason && reason.refused) return settle(reason.refused as Refused);
      setSaveError(errorMessage(reason));
      return 'failed';
    }).finally(() => { saving.current = undefined; });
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
  // A reason counts only while the field still holds what was refused.
  const problems = Object.fromEntries(Object.entries(refused).filter(([key]) => key in typing && typing[key] === refusedValues.current[key]));
  return { brief, problems, data: { ...brief?.data, ...typing } as BriefData, dirty: Object.keys(typing).length > 0, marked, failure, saveError, edit, flush, show };
}
