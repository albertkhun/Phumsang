import { useState } from 'react';
import { regenerateInvite } from '../../api/adminApi';
import { Notice, Section } from '../ui';
import MessageComposer from '../booking/MessageComposer';
import { fmtDateTime } from '../../utils/format';
import AccountLinkBox from './AccountLinkBox';

// For an owner who has no login yet: creates their account setup link and
// gets it ready to send. application: the owner's approved application.
export default function SendAccountLink({ application }) {
  const [invite, setInvite] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await regenerateInvite(application._id);
      setInvite({ inviteUrl: res.data.inviteUrl, email: res.data.email, messages: res.data.messages });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const message = invite?.messages?.[0];
  const expiresAt = application.invite?.expiresAt;

  return (
    <Section title="Account setup link">
      <p className="text-ink-700">
        This owner has no login yet. Send them a link to set one up. You can manage their portal either way.
      </p>
      {!invite && expiresAt && (
        <p className="sub mt-1">
          {new Date(expiresAt) > new Date() ? `The last link expires ${fmtDateTime(expiresAt)}.` : `The last link expired ${fmtDateTime(expiresAt)}.`}{' '}
          A new link stops the old one working.
        </p>
      )}
      {error && <div className="mt-3"><Notice tone="bad">{error}</Notice></div>}
      <div className="mt-3 flex flex-col gap-6">
        {invite ? (
          <AccountLinkBox invite={invite} phone={application.contactNumber} emailAddress={application.email} />
        ) : (
          <div>
            <button type="button" className="btn-secondary" onClick={create} disabled={busy}>
              {busy ? 'Creating…' : 'Create setup link'}
            </button>
          </div>
        )}
        {message && <MessageComposer title="Message with the link" name={message.name} phone={message.phone} template={message.text} />}
      </div>
    </Section>
  );
}
