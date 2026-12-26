import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listApplications, getApplication, approveApplication, rejectApplication, regenerateInvite, createOwnerInvite, deleteApplication } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, Modal, Notice, Field, useDebounced } from '../../components/ui';
import Icon from '../../components/common/Icon';
import MessageComposer from '../../components/booking/MessageComposer';
import { fmtShortDate, fmtDateTime, formatPhone } from '../../utils/format';
import { whatsappLink, smsLink } from '../../utils/messageLinks';
import { cldUrl } from '../../utils/image';
import ManagePortalButton from '../../components/owners/ManagePortalButton';

const statusTone = { pending: 'amber', approved: 'green', rejected: 'red' };

export default function Applications() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('pending');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [data, setData] = useState({ items: [], counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  // Link returned when the admin creates one; shown once in the modal.
  const [createdInvite, setCreatedInvite] = useState(null);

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
    setCreatedInvite(null);
  };

  const onCreated = (res) => {
    const app = res.application;
    setCreating(false);
    setCreatedInvite({ id: app._id, inviteUrl: res.inviteUrl, email: res.email, messages: res.messages });
    setStatus('approved');
    setParams({ open: app._id });
    load();
  };

  const counts = data.counts || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <Page
      title="Partner applications"
      subtitle="Owners applying to list a homestay. Verify, then approve or reject."
      actions={
        <button className="btn-primary" onClick={() => setCreating(true)}>
          <Icon name="add" />
          Create owner account
        </button>
      }
    >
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
        <SearchInput value={q} onChange={setQ} placeholder="Search name, phone or homestay" className="md:w-80" />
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
                    <img src={cldUrl(a.photos[0].url, 80)} loading="lazy" decoding="async" alt="" className="h-10 w-10 rounded-lg object-cover" />
                  ) : (
                    <span className="h-10 w-10 rounded-lg bg-sand-200" />
                  )}
                  <div>
                    <p className="font-medium text-ink-900">
                      {a.homestayName} {a.source === 'admin' && <AdminBadge />}
                    </p>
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
              {a.photos?.[0]?.url && <img src={cldUrl(a.photos[0].url, 128)} loading="lazy" decoding="async" alt="" className="h-16 w-16 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-ink-900">{a.homestayName}</p>
                  <div className="flex gap-1">
                    {a.source === 'admin' && <AdminBadge />}
                    <Badge tone={statusTone[a.status]}>{a.status}</Badge>
                  </div>
                </div>
                <p className="text-sm text-ink-700">{a.fullName} · {formatPhone(a.contactNumber)}</p>
                <p className="truncate text-xs text-ink-500">{a.location || '—'} · {fmtShortDate(a.createdAt)}</p>
              </div>
            </div>
          )}
        />
      </div>

      {openId && (
        <ApplicationModal
          key={openId}
          id={openId}
          initialInvite={createdInvite && createdInvite.id === openId ? createdInvite : null}
          onClose={close}
          onChanged={load}
        />
      )}
      {creating && <CreateInviteModal onClose={() => setCreating(false)} onCreated={onCreated} />}
    </Page>
  );
}

const AdminBadge = () => <Badge tone="lake">Added by admin</Badge>;

const EMPTY_FORM = { fullName: '', homestayName: '', email: '', contactNumber: '', location: '' };

// Admin onboards an owner verified offline: creates the owner account at once
// (so the team can set up the homestay through "Manage portal") and the
// single-use link the owner opens to choose how they sign in.
function CreateInviteModal({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await createOwnerInvite(form);
      onCreated(res.data);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal open title="Create owner account" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm text-ink-500">
          For owners you have already verified. The account is created now, so you can set up and manage their homestay straight
          away. Send them the single-use link (valid 7 days) by WhatsApp or SMS to choose how they sign in.
        </p>
        <Field label="Owner name">
          <input className="input" value={form.fullName} onChange={set('fullName')} autoComplete="off" required />
        </Field>
        <Field label="Homestay name">
          <input className="input" value={form.homestayName} onChange={set('homestayName')} required />
        </Field>
        <Field label="Phone" hint="10-digit mobile number, for WhatsApp / SMS.">
          <input className="input" type="tel" inputMode="numeric" value={form.contactNumber} onChange={set('contactNumber')} required />
        </Field>
        <Field label="Email (optional)" hint="Leave blank if they don't use email. They choose a login when they open the link.">
          <input className="input" type="email" value={form.email} onChange={set('email')} autoComplete="off" />
        </Field>
        <Field label="Location (optional)">
          <input className="input" value={form.location} onChange={set('location')} />
        </Field>
        {error && <Notice tone="red">{error}</Notice>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Creating…' : 'Create account'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ApplicationModal({ id, initialInvite = null, onClose, onChanged }) {
  const [app, setApp] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [invite, setInvite] = useState(initialInvite); // { inviteUrl, email, messages } right after create/approve/regenerate
  const [confirmReject, setConfirmReject] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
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

  const remove = async () => {
    setBusy('delete');
    setError('');
    try {
      await deleteApplication(id);
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
      setConfirmDelete(false);
      setBusy('');
    }
  };

  // An owner who hasn't claimed their account still needs this record for
  // their account link (the server refuses these too).
  const canDelete = app && app.status !== 'pending' && !(app.owner && !app.invite?.usedAt);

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
              {app.source === 'admin' && <AdminBadge />}
              <span className="text-xs text-ink-500">{app.source === 'admin' ? 'Created' : 'Submitted'} {fmtDateTime(app.createdAt)}</span>
            </div>
            <dl className="mt-4 divide-y divide-line text-sm">
              {[
                ['Applicant', app.fullName],
                ['Phone', formatPhone(app.contactNumber)],
                ['Email', app.email || '—'],
                ['Homestay', app.homestayName],
                ['Location', app.location || '—'],
                ...(app.source === 'admin' ? [] : [['Signed in when applying', app.applicant ? 'Yes' : 'No']]),
                ...(app.reviewedAt ? [['Reviewed', fmtDateTime(app.reviewedAt)]] : []),
                ...(app.status === 'approved'
                  ? [[
                      'Owner account',
                      app.owner && app.owner.claimed !== false
                        ? `Created (${app.owner.email || app.owner.fullName})`
                        : app.owner
                          ? app.invite?.expiresAt
                            ? `Set up · not claimed yet · link expires ${fmtDateTime(app.invite.expiresAt)}`
                            : 'Set up · not claimed yet'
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

            {app.source !== 'admin' && <p className="mt-4 text-sm font-medium text-ink-700">Photos</p>}
            {app.source === 'admin' ? null : app.photos?.length ? (
              <div className="mt-2 grid grid-cols-3 gap-2">
                {app.photos.map((p) => (
                  <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                    <img src={cldUrl(p.url, 500)} loading="lazy" decoding="async" alt="" className="aspect-square w-full rounded-lg object-cover" />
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
                    <button className="btn-primary bg-red-600 hover:bg-red-700" disabled={!!busy} onClick={() => act('reject')}>
                      {busy === 'reject' ? 'Rejecting…' : 'Yes, reject'}
                    </button>
                    <button className="btn-ghost" onClick={() => setConfirmReject(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {app.status === 'approved' && !app.invite?.usedAt && (
                <button className="btn-secondary" disabled={!!busy} onClick={() => act('invite')}>
                  {busy === 'invite' ? 'Creating…' : 'Create a new account link'}
                </button>
              )}
              {app.owner?._id && (
                <>
                  <ManagePortalButton owner={app.owner} onError={setError} />
                  <Link className="btn-ghost" to={`/owners/${app.owner._id}`}>
                    Open owner
                  </Link>
                </>
              )}
              {canDelete && !confirmDelete && (
                <button className="btn-ghost text-red-700 hover:bg-red-50 hover:text-red-700" disabled={!!busy} onClick={() => setConfirmDelete(true)}>
                  <Icon name="delete" />
                  Delete
                </button>
              )}
              {canDelete && confirmDelete && (
                <div className="w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  Delete this application and its photos? This can&apos;t be undone.
                  {app.owner && " The owner's account, homestays and bookings are kept."}
                  {app.status === 'approved' && !app.owner && !app.invite?.usedAt && ' The account link sent to this person will stop working.'}
                  <div className="mt-2 flex gap-2">
                    <button className="btn-primary bg-red-600 hover:bg-red-700" disabled={!!busy} onClick={remove}>
                      {busy === 'delete' ? 'Deleting…' : 'Yes, delete'}
                    </button>
                    <button className="btn-ghost" disabled={!!busy} onClick={() => setConfirmDelete(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {invite && (
              <div className="rounded-xl border border-line bg-sand-50 p-4">
                <p className="text-sm font-semibold text-ink-900">Owner account link (single use, valid 7 days)</p>
                <p className="mt-2 break-all rounded-lg bg-white p-2 text-xs text-ink-700">{invite.inviteUrl}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className="btn-sm-neutral" onClick={copy}>
                    {copied ? 'Copied!' : 'Copy link'}
                  </button>
                  <a className="btn-sm border-transparent bg-green-600 text-white hover:bg-green-700" href={whatsappLink(app.contactNumber, message?.text || invite.inviteUrl)} target="_blank" rel="noreferrer">
                    WhatsApp
                  </a>
                  <a className="btn-sm-neutral" href={smsLink(app.contactNumber, message?.text || invite.inviteUrl)}>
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
