import { useState } from 'react';
import { regenerateInvite } from '../../api/adminApi';
import { Notice } from '../ui';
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
    <>
      <section className="card p-5">
        <h2 className="font-semibold text-lg text-ink-900">Account setup link</h2>
        <p className="mt-1 text-sm text-ink-700">
          This owner has no login yet. Send them a link to set one up. You can manage their portal either way.
        </p>
        {!invite && expiresAt && (
          <p className="mt-2 text-xs text-ink-500">
            {new Date(expiresAt) > new Date() ? `Last link expires ${fmtDateTime(expiresAt)}.` : `Last link expired ${fmtDateTime(expiresAt)}.`}{' '}
            Creating a new link stops the old one working.
          </p>
        )}
        {error && <div className="mt-3"><Notice tone="red">{error}</Notice></div>}
        {invite ? (
          <div className="mt-3"><AccountLinkBox invite={invite} phone={application.contactNumber} emailAddress={application.email} /></div>
        ) : (
          <button type="button" className="btn-primary mt-3 w-full !py-2" onClick={create} disabled={busy}>
            {busy ? 'Creating…' : 'Create account setup link'}
          </button>
        )}
      </section>
      {message && <MessageComposer title="Account setup link → owner" name={message.name} phone={message.phone} template={message.text} />}
    </>
  );
}
