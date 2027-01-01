import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertDialog } from '@base-ui/react/alert-dialog';

// The question box itself. Only for what can't be undone: anything that can
// be switched back just happens, with an Undo in the message (see toast.jsx).
export function Question({ open, title, body, action, keep = 'Cancel', onAnswer }) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !next && onAnswer(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="ask-scrim z-[80]" />
        <AlertDialog.Popup className="ask z-[80] p-5">
          <AlertDialog.Title className="text-lg font-semibold text-ink-900 [overflow-wrap:anywhere]">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-1.5 text-ink-700 [overflow-wrap:anywhere]">{body}</AlertDialog.Description>
          <div className="mt-5 flex flex-wrap justify-end gap-2 max-md:flex-col-reverse">
            <AlertDialog.Close className="btn-secondary">{keep}</AlertDialog.Close>
            <button type="button" className="btn-danger" onClick={() => onAnswer(true)}>{action}</button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

//   const ask = useAsk();
//   if (await ask({ title: 'Delete banner?', body: '…', action: 'Delete banner' })) …
const Context = createContext(null);
export const useAsk = () => useContext(Context);

export function AskProvider({ children }) {
  // The words stay while the box fades out.
  const [question, setQuestion] = useState({});
  const [open, setOpen] = useState(false);
  const resolver = useRef(null);

  const ask = useCallback(
    (q) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setQuestion(q);
        setOpen(true);
      }),
    []
  );
  const answer = (yes) => {
    setOpen(false);
    resolver.current?.(yes);
    resolver.current = null;
  };

  return (
    <Context.Provider value={ask}>
      {children}
      <Question open={open} {...question} onAnswer={answer} />
    </Context.Provider>
  );
}
