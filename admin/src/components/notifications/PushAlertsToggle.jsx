import { useNotifications } from '../../context/NotificationContext';

// "Alerts on this device": Chrome system notifications on the phone/laptop
// this admin is using, even with the panel closed.
// variant="strip" → compact prompt in the bell dropdown (hidden once on).
// variant="full"  → status, On/Off and a test, for Settings and Notifications.
export default function PushAlertsToggle({ variant = 'full' }) {
  const { push } = useNotifications();
  const { permission, on, busy, error, testSent, enable, disable, test } = push;

  if (variant === 'strip') {
    if (on || permission === 'unsupported') return null;
    if (permission === 'denied') {
      return (
        <p className="bg-warn-wash px-4 py-2 text-xs text-warn">
          Alerts are blocked. Allow notifications for this site in Chrome&apos;s site settings.
        </p>
      );
    }
    return (
      <div className="flex items-center justify-between gap-3 bg-wash-50 px-4 py-2 text-xs text-ink-700">
        <p>Get alerts on this device, even with the panel closed.</p>
        <button type="button" onClick={enable} disabled={busy} className="link shrink-0 disabled:opacity-50">
          {busy ? 'Turning on…' : 'Turn on'}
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
    <div className="flex flex-col items-start gap-3">
      <p className="text-ink-700">{status}</p>
      {(permission === 'default' || permission === 'granted') && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={on ? disable : enable} disabled={busy} className={on ? 'btn-secondary' : 'btn-primary'}>
            {busy ? 'Please wait…' : on ? 'Turn off' : 'Turn on'}
          </button>
          {on && (
            <button type="button" onClick={test} disabled={busy} className="btn-secondary">
              Send test alert
            </button>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-bad">{error}</p>}
      {testSent && (
        <div role="status" className="text-ink-700">
          <p className="font-medium text-ink-900">Test alert sent. If nothing appeared, this device is hiding it. Check:</p>
          <ul className="mt-1 list-disc pl-5">
            <li>Android: Settings, Apps, Chrome. Allow Notifications and set Battery to Unrestricted.</li>
            <li>Mac: System Settings, Notifications, Google Chrome. Allow notifications and turn off Focus.</li>
            <li>Windows: Settings, System, Notifications. Turn on Google Chrome and turn off Do not disturb.</li>
          </ul>
        </div>
      )}
      <p className="sub">
        Set up each phone or laptop separately. On a laptop the panel can be closed, but Chrome must be running. If
        Chrome is quit, alerts from the last 24 hours arrive when it opens again.
      </p>
    </div>
  );
}
