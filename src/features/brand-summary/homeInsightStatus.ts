const statusLabels: Record<string, string> = {
  no_run: 'ยังไม่มีรอบที่เสร็จแล้ว',
  needs_analysis: 'รอวิเคราะห์คลิป',
  ready: 'พร้อมสร้างสรุป',
  queued: 'รอคิว worker',
  running: 'กำลังสรุป',
  complete: 'สรุปสำเร็จ',
  failed: 'สรุปไม่สำเร็จ',
  error: 'ตรวจข้อมูลไม่สำเร็จ',
  analyzed: 'วิเคราะห์แบรนด์แล้ว',
  stalled: 'ค้างคิว',
  cancelled: 'ยกเลิกแล้ว · สร้างใหม่ได้',
};

export function homeInsightStatus(status: string): string {
  return statusLabels[status] || status;
}

export function homeInsightSource(highlight: string, sourceLabel: string): string {
  if (!highlight) return 'ยังไม่มีสรุปที่แสดง';
  if (sourceLabel === 'สรุปสั้นจาก AI') return 'สรุปสั้นจาก AI';
  if (sourceLabel === 'ย่อจากรายงานแบรนด์') return 'ข้อมูลเดิม · ย่อจากรายงานแบรนด์';
  if (sourceLabel === 'ตัวอย่างจากบทวิเคราะห์คลิป') return 'ข้อมูลเดิม · ตัวอย่างจากบทวิเคราะห์คลิป';
  return sourceLabel || 'มีข้อมูลที่แสดง';
}
