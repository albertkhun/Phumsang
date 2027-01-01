import { Toast } from '@base-ui/react/toast';
import Icon from '../common/Icon';

// Short messages at the bottom of the screen, from anywhere:
//   toast('Coupon deactivated', { undo: () => … })
//   toast(err.message, { error: true })
//   toast(title, { content: <…/>, onOpen: () => … })   a live alert
// Pointing at or focusing one stops its clock.
const manager = Toast.createToastManager();

export function toast(title, { undo, error = false, content, onOpen, timeout } = {}) {
  const id = manager.add({
    title,
    priority: error ? 'high' : 'low',
    timeout: timeout ?? (undo || error || content ? 8000 : 4000),
    data: {
      error,
      content,
      undo: undo && (() => { manager.close(id); undo(); }),
      open: onOpen && (() => { manager.close(id); onOpen(); }),
    },
  });
  return id;
}
export const closeToast = (id) => manager.close(id);

function Body({ t }) {
  const { error, content, open } = t.data || {};
  if (content) {
    const inside = (
      <>
        <Toast.Title render={<p />} className="font-semibold text-ink-900" />
        <div className="mt-0.5">{content}</div>
      </>
    );
    return open ? (
      <button type="button" onClick={open} className="min-w-0 flex-1 rounded py-1 text-left">{inside}</button>
    ) : (
      <div className="min-w-0 flex-1 py-1">{inside}</div>
    );
  }
  return (
    <>
      {error && <Icon name="error" className="mt-2.5 self-start text-bad" />}
      <Toast.Title render={<p />} className={`min-w-0 flex-1 py-2 font-medium [overflow-wrap:anywhere] ${error ? 'text-bad' : 'text-ink-900'}`} />
    </>
  );
}

function List() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((t) => (
    <Toast.Root key={t.id} toast={t} swipeDirection={['down', 'right']} className="toast">
      <Toast.Content className={`flex gap-2 overflow-hidden py-2 pl-4 pr-2 transition-opacity duration-200 data-[behind]:opacity-0 data-[expanded]:opacity-100 ${t.data?.content ? 'items-start' : 'items-center'}`}>
        <Body t={t} />
        {t.data?.undo && (
          <button type="button" onClick={t.data.undo} className="btn font-semibold text-lake-700 hover:bg-lake-50">Undo</button>
        )}
        <Toast.Close aria-label="Dismiss" className="btn-icon shrink-0">
          <Icon name="close" />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

export function Toaster({ children }) {
  return (
    <Toast.Provider toastManager={manager} limit={3}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4.25rem)] z-[75] md:inset-x-auto md:bottom-6 md:right-6 md:w-[24rem]">
          <List />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
