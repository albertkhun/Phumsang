import { useEffect, useState } from 'react';
import { smsLink, whatsappLink } from '../../utils/messageLinks';
import { formatPhone } from '../../utils/format';

// Shows an editable, pre-filled message. Nothing is sent until the admin clicks a button,
// which only opens WhatsApp / the SMS app with the message ready to send.
export default function MessageComposer({ title, name, phone, template }) {
  const [text, setText] = useState(template);
  const [opened, setOpened] = useState('');

  useEffect(() => setText(template), [template]);

  const hasPhone = !!String(phone || '').replace(/\D/g, '');
  const rows = Math.min(14, Math.max(5, String(template || '').split('\n').length + 2));

  const open = (kind) => {
    const url = kind === 'wa' ? whatsappLink(phone, text) : smsLink(phone, text);
    if (kind === 'wa') window.open(url, '_blank', 'noopener');
    else window.location.href = url;
    setOpened(kind);
  };

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium text-ink-900">{title}</p>
        {text !== template && (
          <button type="button" onClick={() => setText(template)} className="link shrink-0 text-xs">
            Undo edits
          </button>
        )}
      </div>
      <p className="sub">{hasPhone ? `To ${name || 'unknown'}, ${formatPhone(phone)}` : `${name || 'No name'}, no phone number`}</p>

      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={rows} aria-label={title} className="input mt-2" />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={!hasPhone || !text.trim()} onClick={() => open('wa')} className="btn-secondary">
          Open in WhatsApp
        </button>
        <button type="button" disabled={!hasPhone || !text.trim()} onClick={() => open('sms')} className="btn-secondary">
          Open in SMS
        </button>
        {opened && <p className="sub" role="status">{opened === 'wa' ? 'WhatsApp' : 'The SMS app'} opened. Press Send there.</p>}
      </div>
    </div>
  );
}
