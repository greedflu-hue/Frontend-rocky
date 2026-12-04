import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ClipPage } from '../../api';
import { Button } from '../../components/Button';

export function ClipPagination({ data, loading, onPageChange }: {
  data: ClipPage;
  loading: boolean;
  onPageChange: (page: number) => void;
}) {
  return <div className="clip-pagination flex items-center justify-between gap-2 border-t border-line px-3.5 py-3 text-[.81rem]">
    <span role="status">{data.count.toLocaleString('th-TH')} รายการ</span>
    <div className="flex flex-wrap items-center gap-2.5">
      <Button disabled={loading || data.page <= 1} onClick={() => onPageChange(data.page - 1)}>
        <ArrowLeft size={16} />ก่อนหน้า
      </Button>
      <Button disabled={loading || data.page * data.page_size >= data.count} onClick={() => onPageChange(data.page + 1)}>
        ถัดไป<ArrowRight size={16} />
      </Button>
    </div>
  </div>;
}
