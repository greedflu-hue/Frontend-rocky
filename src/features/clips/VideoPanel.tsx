import { useLayoutEffect, useRef, useState } from 'react';
import { Clapperboard, Play } from 'lucide-react';
import { api } from '../../api';
import { Alert } from '../../components/Alert';
import { errorMessage } from '../../lib/presentation';
import { Button } from '../../components/Button';
import { panelStyles } from '../../components/uiStyles';

const videoStyles = 'mt-[12px] h-[310px] w-full rounded-[9px] bg-rail text-rail-ink';

export function VideoPanel({ clipId, hasVideo }: { clipId: number; hasVideo: boolean }) {
  const [video, setVideo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const panel = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (video) player.current?.focus();
    else if (error && !loading) panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [video, error, loading]);

  async function openVideo() {
    setError('');
    setLoading(true);
    try {
      const response = await api<{ url: string }>('clips/' + clipId + '/video/');
      setVideo(response.url);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setLoading(false); }
  }

  return <section ref={panel} className={`${panelStyles} p-[16px]`}>
    <h2 className="text-[1.15rem] font-semibold">วิดีโอ</h2>
    {video ? <video ref={player} className={videoStyles} controls src={video} tabIndex={0} onError={() => {
      setVideo('');
      setError('เปิดวิดีโอไม่ได้ กดเปิดวิดีโอเพื่อขอลิงก์ใหม่');
    }} /> : <div className={`${videoStyles} grid content-center justify-items-center gap-[16px] p-[15px]`}>
      <Clapperboard size={32} aria-hidden="true" />
      {hasVideo ? <Button variant="primary" onClick={() => void openVideo()} disabled={loading}>
        <Play size={15} />{loading ? 'กำลังขอลิงก์' : 'เปิดวิดีโอ'}
      </Button> : <p>ยังไม่มีวิดีโอของคลิปนี้</p>}
    </div>}
    {error && <Alert className="mt-[9px]">{error}</Alert>}
  </section>;
}
