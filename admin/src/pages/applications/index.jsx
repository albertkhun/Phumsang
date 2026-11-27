import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listApplications, getApplication, approveApplication, rejectApplication, regenerateInvite } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, Modal, Notice, useDebounced } from '../../components/ui';
import MessageComposer from '../../components/booking/MessageComposer';
import { fmtShortDate, fmtDateTime, formatPhone } from '../../utils/format';
import { whatsappLink, smsLink } from '../../utils/messageLinks';

const statusTone = { pending: 'amber', approved: 'green', rejected: 'red' };

export default function Applications() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('pending');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [data, setData] = useState({ items: [], counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    listApplications({ status, q: debouncedQ })
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [status, debouncedQ]);
  useEffect(load, [load]);

  const openId = params.get('open');
  const close = () => {
    params.delete('open');
    setParams(params, { replace: true });
  };

  const counts = data.counts || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <Page title="Partner Applications" subtitle="People applying to list their floating homestays. Verify manually, then approve or reject.">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <FilterPills
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pending', label: 'Pending', count: counts.pending || 0 },
            { value: 'approved', label: 'Approved', count: counts.approved || 0 },
            { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 },
            { value: 'all', label: 'All', count: total },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Name, phone, email, homestay, location" className="md:w-80" />
      </div>

      <div className="mt-4">
        <DataList
          rows={data.items}
          loading={loading}
          error={error}
          emptyTitle="No applications"
          emptySubtitle="Nothing to review right now."
          onRowClick={(a) => setParams({ open: a._id })}
          columns={[
            {
              key: 'homestay',
              header: 'Homestay',
              render: (a) => (
                <div className="flex items-center gap-3">
                  {a.photos?.[0]?.url ? (
                    <img src={a.photos[0].url} alt="" className="h-10 w-10 rounded-lg object-cover" />
                  ) : (
                    <span className="h-10 w-10 rounded-lg bg-sand-200" />
                  )}
                  <div>
                    <p className="font-medium text-ink-900">{a.homestayName}</p>
                    <p className="text-xs text-ink-500">{a.location || '—'}</p>
                  </div>
                </div>
              ),
            },
            { key: 'applicant', header: 'Applicant', render: (a) => <><p className="text-ink-900">{a.fullName}</p><p className="text-xs text-ink-500">{formatPhone(a.contactNumber)}</p></> },
            { key: 'email', header: 'Email', render: (a) => a.email || '—' },
            { key: 'createdAt', header: 'Submitted', render: (a) => fmtShortDate(a.createdAt) },
            { key: 'status', header: 'Status', render: (a) => <Badge tone={statusTone[a.status]}>{a.status}</Badge> },
          ]}
          card={(a) => (
            <div className="flex gap-3">
              {a.photos?.[0]?.url && <img src={a.photos[0].url} alt="" className="h-16 w-16 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-ink-900">{a.homestayName}</p>
                  <Badge tone={statusTone[a.status]}>{a.status}</Badge>
                </div>
                <p className="text-sm text-ink-700">{a.fullName} · {formatPhone(a.contactNumber)}</p>
                <p className="truncate text-xs text-ink-500">{a.location} · {fmtShortDate(a.createdAt)}</p>
              </div>
            </div>
          )}
        />
      </div>

      {openId && <ApplicationModal id={openId} onClose={close} onChanged={load} />}
    </Page>
  );
}

function ApplicationModal({ id, onClose, onChanged }) {
  const [app, setApp] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [invite, setInvite] = useState(null); // { inviteUrl, email } right after approve/regenerate
  const [confirmReject, setConfirmReject] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    getApplication(id)
      .then((res) => setApp(res.data))
      .catch((err) => setError(err.message));
  }, [id]);
  useEffect(load, [load]);

  const act = async (kind) => {
    setBusy(kind);
    setError('');
    try {
      const res =
        kind === 'approve' ? await approveApplication(id) : kind === 'reject' ? await rejectApplication(id) : await regenerateInvite(id);
      if (res.data.inviteUrl) setInvite({ inviteUrl: res.data.inviteUrl, email: res.data.email, messages: res.data.messages });
      setConfirmReject(false);
      load();
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const message = (invite && invite.messages && invite.messages[0]) || (app && app.messages && app.messages[0]);
  const emailNote = invite?.email && {
    sent: { tone: 'green', text: `Account link emailed to ${app?.email}.` },
    not_configured: { tone: 'amber', text: 'Email is not set up yet (RESEND_API_KEY). Send the link by WhatsApp or SMS below.' },
    failed: { tone: 'red', text: `The email could not be sent${invite.email.error ? ` (${invite.email.error})` : ''}. Send the link by WhatsApp or SMS below.` },
  }[invite.email.status];

  return (
    <Modal open title={app ? app.homestayName : 'Application'} onClose={onClose} wide>
      {!app && !error && <p className="text-sm text-ink-500">Loading…</p>}
      {error && <Notice tone="red">{error}</Notice>}
      {app && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone={statusTone[app.status]}>{app.status}</Badge>
              <span className="text-xs text-ink-500">Submitted {fmtDateTime(app.createdAt)}</span>
            </div>
            <dl className="mt-4 divide-y divide-ink-500/10 text-sm">
              {[
                ['Applicant', app.fullName],
                ['Phone', formatPhone(app.contactNumber)],
                ['Email', app.email || '—'],
                ['Homestay', app.homestayName],
                ['Location', app.location || '—'],
                ['Signed in when applying', app.applicant ? 'Yes' : 'No'],
                ...(app.reviewedAt ? [['Reviewed', fmtDateTime(app.reviewedAt)]] : []),
                ...(app.status === 'approved'
                  ? [[
                      'Owner account',
                      app.owner
                        ? `Created (${app.owner.email})`
                        : app.invite?.expiresAt
                          ? `Link sent · expires ${fmtDateTime(app.invite.expiresAt)}`
                          : 'Not created yet',
                    ]]
                  : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2">
                  <dt className="text-ink-500">{k}</dt>
                  <dd className="text-right font-medium text-ink-900">{v}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-4 text-sm font-medium text-ink-700">Photos</p>
            {app.photos?.length ? (
              <div className="mt-2 grid grid-cols-3 gap-2">
                {app.photos.map((p) => (
                  <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                    <img src={p.url} alt="" className="aspect-square w-full rounded-lg object-cover" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm text-ink-500">No photos uploaded.</p>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              {app.status === 'pending' && !confirmReject && (
                <>
                  <button className="btn-primary" disabled={!!busy} onClick={() => act('approve')}>
                    {busy === 'approve' ? 'Approving…' : 'Approve & send account link'}
                  </button>
                  <button className="btn-secondary" disabled={!!busy} onClick={() => setConfirmReject(true)}>
                    Reject
                  </button>
                </>
              )}
              {confirmReject && (
                <div className="w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  Reject this application? The applicant gets a short email.
                  <div className="mt-2 flex gap-2">
                    <button className="rounded-full bg-red-600 px-4 py-2 font-medium text-white" disabled={!!busy} onClick={() => act('reject')}>
                      {busy === 'reject' ? 'Rejecting…' : 'Yes, reject'}
                    </button>
                    <button className="rounded-full px-4 py-2 font-medium text-ink-700" onClick={() => setConfirmReject(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {app.status === 'approved' && !app.owner && (
                <button className="btn-secondary" disabled={!!busy} onClick={() => act('invite')}>
                  {busy === 'invite' ? 'Creating…' : 'Create a new account link'}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {invite && (
              <div className="rounded-xl bg-lake-50 p-4">
                <p className="text-sm font-semibold text-lake-800">Owner account link (single use, valid 7 days)</p>
                <p className="mt-2 break-all rounded-lg bg-white p-2 text-xs text-ink-700">{invite.inviteUrl}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-lake-700 ring-1 ring-lake-600/30" onClick={copy}>
                    {copied ? 'Copied!' : 'Copy link'}
                  </button>
                  <a className="rounded-full bg-green-600 px-3 py-1.5 text-xs font-medium text-white" href={whatsappLink(app.contactNumber, message?.text || invite.inviteUrl)} target="_blank" rel="noreferrer">
                    WhatsApp
                  </a>
                  <a className="rounded-full bg-lake-600 px-3 py-1.5 text-xs font-medium text-white" href={smsLink(app.contactNumber, message?.text || invite.inviteUrl)}>
                    SMS
                  </a>
                </div>
                {emailNote && <div className="mt-3"><Notice tone={emailNote.tone}>{emailNote.text}</Notice></div>}
                <p className="mt-2 text-xs text-ink-500">For security the link is only shown now. Create a new one if it gets lost.</p>
              </div>
            )}
            {message && (
              <MessageComposer
                key={message.text}
                title={`Message: ${message.title}`}
                name={message.name}
                phone={message.phone}
                template={message.text}
              />
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
