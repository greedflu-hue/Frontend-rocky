import { useEffect, useState } from 'react';
import { api } from '../api';
import { Notice } from '../components/RetroNotice';
import { LineCard } from '../features/brand-summary/LinePreview';
import { forwardLineCard, lineShareToken, type LineFlexMessage } from '../features/brand-summary/lineSharing';
import type { LineDraft } from '../features/brand-summary/reportText';
import { errorMessage } from '../lib/presentation';

// Comparison cards come with a draft; home-page summary cards are shown from the message itself.
type SharedCard = { liff_id: string; content: LineFlexMessage; draft?: LineDraft; report_url?: string };

function cardLines(node: unknown): string[] {
  if (!node || typeof node !== 'object') return [];
  const { type, text, layout, contents } = node as { type?: string; text?: string; layout?: string; contents?: unknown };
  if (type === 'text') return text ? [text] : [];
  if (type === 'bubble') {
    const { header, body } = node as { header?: unknown; body?: unknown };
    return [...cardLines(header), ...cardLines(body)];
  }
  const lines = (Array.isArray(contents) ? contents : [contents]).flatMap(cardLines);
  return layout === 'horizontal' ? [lines.join(' · ')] : lines;
}
type LiffClient = typeof import('@line/liff').default;

export function LineSharePage() {
  const [data, setData] = useState<SharedCard>();
  const [client, setClient] = useState<LiffClient>();
  const [status, setStatus] = useState<'loading' | 'login' | 'ready' | 'sending' | 'sent' | 'cancelled'>('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(''); setStatus('loading'); setClient(undefined); setData(undefined);
    async function load() {
      try {
        const token = lineShareToken(window.location.search);
        const card = await api<SharedCard>(`line-share/${encodeURIComponent(token)}/?card_version=2`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setData(card);
        const { default: sdk } = await import('@line/liff');
        await sdk.init({ liffId: card.liff_id });
        if (controller.signal.aborted) return;
        setClient(sdk); setStatus(sdk.isLoggedIn() ? 'ready' : 'login');
        // Inside the LINE app the person is already signed in: go straight to choosing recipients.
        if (sdk.isInClient() && sdk.isLoggedIn()) await share(sdk, card);
      } catch (failure) {
        if (!controller.signal.aborted) setError(errorMessage(failure));
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  async function share(sdk: LiffClient, card: SharedCard) {
    setError(''); setStatus('sending');
    try {
      const result = await forwardLineCard(sdk, card.content);
      setStatus(result);
      if (result === 'sent' && sdk.isInClient()) sdk.closeWindow();
    } catch (failure) {
      setError(errorMessage(failure)); setStatus('ready');
    }
  }

  return <main>
    <section className="home-wrap">
      <div className="cmp-panel">
        <h1 style={{ fontSize: 'clamp(1.75rem, 7vw, 3rem)' }}>ส่งต่อการ์ด ShugarVibe Sight</h1>
        <p>เลือกเพื่อน กลุ่ม หรือแชตใน LINE ด้วยตัวเอง การ์ดจะส่งในนามบัญชี LINE ของคุณ ไม่ใช่ OA</p>
        <p className="cmp-note">หน้านี้แสดงเฉพาะข้อมูลบนการ์ด ไม่เปิดรายงานฉบับเต็ม วิดีโอ หรือข้อมูลบัญชี รายงานฉบับเต็มยังต้องเข้าสู่ระบบ ShugarVibe Sight</p>
        {error && <Notice>{error}</Notice>}
        {!error && status === 'loading' && <p role="status">กำลังตรวจการ์ดและเปิด LINE</p>}
        {data?.draft && data.report_url ? <LineCard draft={data.draft} reportUrl={data.report_url} />
          : data && <ul className="grid gap-1 border border-line p-3 text-sm">
            {cardLines(data.content.contents).map((line, index) => <li key={index}>{line}</li>)}
          </ul>}
        <div className="cmp-actions">
          {status === 'login' && <button className="btn btn--primary" type="button"
            onClick={() => client?.login({ redirectUri: window.location.href })}>เข้าสู่ระบบ LINE เพื่อเลือกผู้รับ</button>}
          {client && status !== 'login' && <button className="btn btn--primary" type="button"
            disabled={status === 'loading' || status === 'sending' || status === 'sent'} onClick={() => { if (data) void share(client, data); }}>
            {status === 'sending' ? 'กำลังเปิดตัวเลือกผู้รับ' : status === 'sent' ? 'LINE ยืนยันการส่งต่อแล้ว' : 'เลือกเพื่อน/กลุ่มเพื่อส่งการ์ด'}
          </button>}
          {error && !client && <button className="btn" type="button" onClick={() => setAttempt((value) => value + 1)}>ตรวจการ์ดอีกครั้ง</button>}
        </div>
        {status === 'sent' && <Notice tone="ok">LINE ยืนยันการส่งต่อแล้ว ไม่ใช่การยืนยันว่าผู้รับอ่านแล้ว</Notice>}
        {status === 'cancelled' && <Notice tone="warn">ยกเลิกการเลือกผู้รับ ยังไม่ได้ส่งต่อการ์ด</Notice>}
        <p className="cmp-note">ไม่มีการส่งเมื่อเปิดหน้านี้ และไม่มีการลองส่งซ้ำอัตโนมัติ ไม่รองรับ OpenChat</p>
      </div>
    </section>
  </main>;
}
