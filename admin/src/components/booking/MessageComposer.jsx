import { useEffect, useState } from 'react';
import { smsLink, whatsappLink } from '../../utils/messageTemplates';

// Shows an editable, pre-filled message. Nothing is sent until the admin clicks a button,
// which only opens WhatsApp / the SMS app with the message ready to send.
export default function MessageComposer({ title, name, phone, template }) {
  const [text, setText] = useState(template);
  const [opened, setOpened] = useState('');

  useEffect(() => setText(template), [template]);

  const hasPhone = !!String(phone || '').replace(/\D/g, '');

  const open = (kind) => {
    const url = kind === 'wa' ? whatsappLink(phone, text) : smsLink(phone, text);
    if (kind === 'wa') window.open(url, '_blank', 'noopener');
    else window.location.href = url;
    setOpened(kind);
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-ink-900">{title}</p>
          <p className="text-sm text-ink-500">
            {name || '—'} &middot; {phone || 'No phone number'}
          </p>
        </div>
        {text !== template && (
          <button onClick={() => setText(template)} className="text-xs font-medium text-lake-700">
            Reset message
          </button>
        )}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        className="mt-3 w-full rounded-lg border border-ink-500/20 bg-white p-3 text-sm text-ink-900 focus:border-lake-600 focus:outline-none"
      />

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          disabled={!hasPhone || !text.trim()}
          onClick={() => open('wa')}
          className="rounded-full bg-green-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          Send on WhatsApp
        </button>
        <button
          disabled={!hasPhone || !text.trim()}
          onClick={() => open('sms')}
          className="rounded-full bg-lake-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          Send via SMS
        </button>
      </div>
      <p className="mt-2 text-xs text-ink-500">
        {opened
          ? `${opened === 'wa' ? 'WhatsApp' : 'SMS app'} opened — press Send there to deliver it.`
          : 'Review or edit the message, then choose how to send. It opens the app pre-filled; you press Send there.'}
      </p>
    </div>
  );
}