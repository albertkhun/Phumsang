import { useNotifications } from '../../context/NotificationContext';
import Icon from '../common/Icon';

// "Alerts on this device": Chrome system notifications on the phone/laptop
// this admin is using, even with the panel closed.
// variant="strip" → compact prompt in the bell dropdown (hidden once on).
// variant="card"  → full row with On/Off for the Settings page.
export default function PushAlertsToggle({ variant = 'card' }) {
  const { push } = useNotifications();
  const { permission, on, busy, error, enable, disable } = push;

  if (variant === 'strip') {
    if (on || permission === 'unsupported') return null;
    if (permission === 'denied') {
      return (
        <div className="flex items-start gap-2 border-b border-line bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <Icon name="notifications_off" size={16} className="mt-px" />
          Alerts are blocked. Allow notifications for this site in Chrome's site settings.
        </div>
      );
    }
    return (
      <div className="flex items-center justify-between gap-3 border-b border-line bg-sand-50 px-4 py-2">
        <p className="flex items-center gap-2 text-xs text-ink-700">
          <Icon name="notifications_active" size={16} className="text-ink-500" />
          Get alerts on this device, even with the panel closed.
        </p>
        <button onClick={enable} disabled={busy} className="shrink-0 py-2 text-xs font-semibold text-lake-800 disabled:opacity-50">
          {busy ? 'Enabling…' : 'Enable'}
        </button>
      </div>
    );
  }

  const status = {
    unsupported: 'This browser can’t receive push alerts. Use Chrome on Android or a laptop.',
    denied: 'Blocked in this browser. Open site settings from the address bar, allow Notifications, then reload.',
    default: 'Get a system notification for every booking and application, even with the panel closed.',
    granted: on ? 'On. This device gets a system notification for every admin alert.' : 'Off on this device.',
  }[permission];

  return (
    <div className="card flex flex-col gap-4 p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink-900">
          <Icon name={on ? 'notifications_active' : 'notifications'} className="text-ink-500" />
          Alerts on this device
        </h2>
        <p className="mt-1.5 text-sm text-ink-500">{status}</p>
      </div>
      {(permission === 'default' || permission === 'granted') && (
        <div>
          <button onClick={on ? disable : enable} disabled={busy} className={on ? 'btn-secondary' : 'btn-primary'}>
            <Icon name={on ? 'notifications_off' : 'notifications_active'} />
            {busy ? 'Please wait' : on ? 'Turn off' : 'Turn on'}
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="border-t border-line pt-3 text-xs leading-5 text-ink-500">
        Set up each phone or laptop separately. The device must also allow Chrome to show notifications. Android:
        Settings, Apps, Chrome, Notifications. Mac: System Settings, Notifications, Google Chrome.
      </p>
    </div>
  );
}
