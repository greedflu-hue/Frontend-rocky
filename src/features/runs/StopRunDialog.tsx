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
      ? 'รอบ ' + runLabel + ' และข้อมูลคลิปกับรายงานที่ผูกกับรอบนี้จะถูกลบ ประวัติรอบอื่นและรายงานของทีมยังดูได้ตามเดิม'
      : 'ระบบจะเก็บไฟล์และรายงานที่ทำสำเร็จแล้วไว้'}
    cancelLabel={deleting ? 'ยกเลิก' : 'ทำงานต่อ'} confirmLabel={deleting ? 'ลบรอบนี้' : 'หยุดรอบนี้'}
    onClose={onClose} onConfirm={onConfirm} />;
}
