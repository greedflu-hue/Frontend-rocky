import { useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

type Question = { title: string; description: string; confirmLabel: string; onConfirm: () => void };

/** Asks before an action. Put the returned dialog on the page once; `onConfirm` keeps the values the person was shown. */
export function useConfirm() {
  const [question, setQuestion] = useState<Question>();
  const dialog = <ConfirmDialog open={!!question} title={question?.title ?? ''} description={question?.description ?? ''}
    cancelLabel="กลับไปก่อน" confirmLabel={question?.confirmLabel ?? 'ยืนยัน'}
    onClose={() => setQuestion(undefined)} onConfirm={() => {
      setQuestion(undefined);
      question?.onConfirm();
    }} />;
  return [setQuestion as (question: Question) => void, dialog] as const;
}
