import { Component, type ReactNode } from 'react';

/** Keeps the menu on screen when a page cannot be loaded or drawn, instead of a blank window. */
export class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    // Fades in late: after a deploy main.tsx is already reloading, and the message would only flash.
    return <section className="home-wrap" role="alert" style={{ paddingBlock: 64, animation: 'sv-fade .3s ease 1s both' }}>
      <h1>เปิดหน้านี้ไม่สำเร็จ</h1>
      <p style={{ marginBlock: 12 }}>ตรวจอินเทอร์เน็ตแล้วโหลดใหม่ หากยังไม่ได้ ให้เปิดเมนูอื่นก่อนแล้วแจ้งผู้ดูแล</p>
      <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>โหลดหน้านี้ใหม่</button>
    </section>;
  }
}
