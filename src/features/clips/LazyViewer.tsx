import type { LazyViewerGuess } from '../../api';
import { watchedText } from '../../lib/clipMetrics';
import '../../styles/clip-info.css';

/** Gemini's guess at when a lazy viewer swipes away and whether they would buy; never shown as a measurement. */
export function LazyViewer({ guess, length }: { guess: LazyViewerGuess | null | undefined; length: number | null }) {
  if (!guess) return null;
  return <section className="lazy-viewer" aria-label="เวลาดูต่อคลิป">
    <h4>เวลาดูต่อคลิป <span className="clip-meta__ad">AI ประเมิน</span></h4>
    <dl>
      <div><dt>ปัดทิ้งที่</dt><dd>{watchedText(guess.seconds, length)}</dd>{guess.reason && <dd className="lazy-viewer__why">{guess.reason}</dd>}</div>
      <div><dt>อยากซื้อ</dt><dd>{guess.buy}/10</dd>{guess.buy_reason && <dd className="lazy-viewer__why">{guess.buy_reason}</dd>}</div>
    </dl>
    <p>คาดเดาว่าคนขี้เกียจจะปัดทิ้งตอนไหนจากเนื้อหาคลิป ไม่ใช่เวลาดูจริงจาก TikTok</p>
  </section>;
}
