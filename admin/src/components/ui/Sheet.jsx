import { createContext, Fragment, useContext, useReducer, useRef, useState } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import useIsMobile from '../../hooks/useIsMobile';
import Icon from '../common/Icon';
import { Question } from './confirm';

// Lets a dialog play its closing movement after the page has dropped it:
//   <KeepWhileClosing>{selected && <PaymentPanel p={selected} … />}</KeepWhileClosing>
// The last dialog stays until it has slid away. Each opening is a fresh one
// (its own key), so a form never starts with the previous record's answers.
const Closing = createContext(null);

export function KeepWhileClosing({ children }) {
  const kept = useRef(null);
  const wasOpen = useRef(false);
  const opening = useRef(0);
  const [, redraw] = useReducer((n) => n + 1, 0);
  const open = !!children;
  if (open && !wasOpen.current) opening.current += 1;
  wasOpen.current = open;
  if (open) kept.current = children;
  const gone = () => {
    if (wasOpen.current) return;
    kept.current = null;
    redraw();
  };
  return (
    <Closing.Provider value={{ closing: !open, gone }}>
      <Fragment key={opening.current}>{kept.current}</Fragment>
    </Closing.Provider>
  );
}

// A task on top of the page. From the right on a computer, so the page stays
// readable beside it; from the bottom on a phone, where it can be dragged away.
//   dirty: something was typed. Closing by accident then asks first.
//   busy:  a save is running, so it stays open.
export function Sheet({ open, title, onClose, dirty = false, busy = false, wide = false, footer, children }) {
  const isMobile = useIsMobile();
  const wrapper = useContext(Closing);
  const [asking, setAsking] = useState(false);

  const onOpenChange = (next, details) => {
    if (next) return;
    if (busy || dirty) {
      details.cancel();
      if (!busy) setAsking(true);
      return;
    }
    onClose();
  };

  return (
    <Drawer.Root
      open={open && !wrapper?.closing}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(now) => !now && wrapper?.gone()}
      swipeDirection={isMobile ? 'down' : 'right'}
    >
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop className="scrim z-[70]" />
          <Drawer.Viewport className={`fixed inset-0 z-[70] flex ${isMobile ? 'items-end' : 'justify-end'}`}>
            <Drawer.Popup className={`sheet ${isMobile ? 'sheet-bottom' : 'sheet-side'}`} style={{ '--panel': wide ? '56rem' : '30rem' }}>
              {isMobile && <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-ink-300" />}
              <header className="flex shrink-0 items-center gap-3 pb-2 pl-4 pr-3 pt-2 md:pb-3 md:pl-6 md:pr-4 md:pt-4">
                <Drawer.Title className="min-w-0 flex-1 text-lg font-semibold text-ink-900 [overflow-wrap:anywhere]">{title}</Drawer.Title>
                <Drawer.Close aria-label="Close" className="btn-icon !rounded-full bg-wash-100 hover:bg-wash-200">
                  <Icon name="close" />
                </Drawer.Close>
              </header>
              <Drawer.Content className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 md:px-6 ${footer ? 'pb-5' : 'pb-[calc(env(safe-area-inset-bottom)+24px)]'}`}>
                {children}
              </Drawer.Content>
              {footer && (
                <footer className="shrink-0 border-t border-line px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 md:px-6 md:pb-4 md:pt-4">{footer}</footer>
              )}
            </Drawer.Popup>
          </Drawer.Viewport>
          <Question
            open={asking}
            title="Discard your changes?"
            body="What you entered here has not been saved."
            action="Discard changes"
            keep="Keep editing"
            onAnswer={(yes) => {
              setAsking(false);
              if (yes) onClose();
            }}
          />
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  );
}
