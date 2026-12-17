import { ConfirmDialog } from '../../components/ConfirmDialog';

interface StopRunDialogProps {
  open: boolean;
  action?: 'stop' | 'delete';
  runLabel?: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function StopRunDialog({ open, action = 'stop', runLabel, onClose, onConfirm }: StopRunDialogProps) {
  const deleting = action === 'delete';
  return <ConfirmDialog open={open}
    title={deleting ? 'ลบรอบนี้?' : 'หยุดรอบนี้?'}
    description={deleting
      ? 'รอบ ' + runLabel + ' ข้อมูลคลิป และรายงานคลิปของรอบนี้จะถูกลบ รายงานสรุปแบรนด์ที่ทำเสร็จแล้วยังเปิดอ่านได้'
      : 'ระบบจะเก็บไฟล์และรายงานที่ทำสำเร็จแล้วไว้'}
    cancelLabel={deleting ? 'ยกเลิก' : 'ทำงานต่อ'} confirmLabel={deleting ? 'ลบรอบนี้' : 'หยุดรอบนี้'}
    onClose={onClose} onConfirm={onConfirm} />;
}
