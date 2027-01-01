import { useState } from 'react';
import { Notice } from '../ui';
import { whatsappLink, smsLink } from '../../utils/messageLinks';

// The owner account link right after it is created (it can't be shown again):
// copy it, or send it by WhatsApp / SMS.
// invite: { inviteUrl, email, messages }, as returned by approve/create/new link.
export default function AccountLinkBox({ invite, phone, emailAddress }) {
  const [copied, setCopied] = useState(false);
  const text = invite.messages?.[0]?.text || invite.inviteUrl;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const emailNote = invite.email && {
    sent: { tone: 'ok', text: `Account link emailed to ${emailAddress}.` },
    not_configured: { tone: 'warn', text: 'Email is not set up yet (RESEND_API_KEY). Send the link by WhatsApp or SMS below.' },
    failed: { tone: 'bad', text: `The email could not be sent${invite.email.error ? ` (${invite.email.error})` : ''}. Send the link by WhatsApp or SMS below.` },
  }[invite.email.status];

  return (
    <div>
      <p className="font-medium text-ink-900">Owner account link</p>
      <p className="sub">Works once, within 7 days. Shown only now, so send it or copy it before you leave.</p>
      <p className="mt-2 break-all rounded border border-line bg-wash-50 px-2.5 py-2 font-mono text-xs text-ink-900">{invite.inviteUrl}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={copy}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
        <a className="btn-secondary" href={whatsappLink(phone, text)} target="_blank" rel="noreferrer">
          Open in WhatsApp
        </a>
        <a className="btn-secondary" href={smsLink(phone, text)}>
          Open in SMS
        </a>
      </div>
      {emailNote && <div className="mt-3"><Notice tone={emailNote.tone}>{emailNote.text}</Notice></div>}
    </div>
  );
}
