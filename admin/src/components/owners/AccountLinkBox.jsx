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
    sent: { tone: 'green', text: `Account link emailed to ${emailAddress}.` },
    not_configured: { tone: 'amber', text: 'Email is not set up yet (RESEND_API_KEY). Send the link by WhatsApp or SMS below.' },
    failed: { tone: 'red', text: `The email could not be sent${invite.email.error ? ` (${invite.email.error})` : ''}. Send the link by WhatsApp or SMS below.` },
  }[invite.email.status];

  return (
    <div className="rounded-xl border border-line bg-sand-50 p-4">
      <p className="text-sm font-semibold text-ink-900">Owner account link (single use, valid 7 days)</p>
      <p className="mt-2 break-all rounded-lg bg-white p-2 text-xs text-ink-700">{invite.inviteUrl}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-sm-neutral" onClick={copy}>
          {copied ? 'Copied!' : 'Copy link'}
        </button>
        <a className="btn-sm border-transparent bg-green-600 text-white hover:bg-green-700" href={whatsappLink(phone, text)} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <a className="btn-sm-neutral" href={smsLink(phone, text)}>
          SMS
        </a>
      </div>
      {emailNote && <div className="mt-3"><Notice tone={emailNote.tone}>{emailNote.text}</Notice></div>}
      <p className="mt-2 text-xs text-ink-500">For security the link is only shown now. Create a new one if it gets lost.</p>
    </div>
  );
}
