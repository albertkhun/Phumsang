import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listApplications, getApplication, approveApplication, rejectApplication, regenerateInvite, createOwnerInvite, deleteApplication } from '../../api/adminApi';
import { Page, SearchInput, Tabs, Toolbar, DataList, Status, Tag, Facts, Modal, KeepWhileClosing, Notice, Field, LoadMore, useDebounced, useDirty } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import MessageComposer from '../../components/booking/MessageComposer';
import { fmtShortDate, fmtDateTime, formatPhone } from '../../utils/format';
import { APPLICATION_STATUS, statusOf } from '../../utils/status';
import { cldUrl } from '../../utils/image';
import ManagePortalButton from '../../components/owners/ManagePortalButton';
import AccountLinkBox from '../../components/owners/AccountLinkBox';

const ApplicationState = ({ status }) => {
  const s = statusOf(APPLICATION_STATUS, status);
  return <Status tone={s.tone}>{s.label}</Status>;
};
const AdminTag = () => <Tag>Added by admin</Tag>;

const fetchApplications = (params) => listApplications(params).then((res) => ({ data: res.data.items, extra: res.data.counts }));

export default function Applications() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('pending');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const filters = useMemo(() => ({ status, q: debouncedQ }), [status, debouncedQ]);
  const { rows, extra, loading, loadingMore, error, hasMore, loadMore, reload: load } = usePagedList(fetchApplications, filters);
  const [creating, setCreating] = useState(false);
  // Link returned when the admin creates one; shown once in the modal.
  const [createdInvite, setCreatedInvite] = useState(null);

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

  const counts = extra || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <Page
      title="Partner applications"
      subtitle="Owners asking to list a homestay."
      actions={
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
          Create owner account
        </button>
      }
    >
      <Tabs
        label="Status"
        value={status}
        onChange={setStatus}
        options={[
          { value: 'pending', label: 'Pending', count: counts.pending || 0 },
          { value: 'approved', label: 'Approved', count: counts.approved || 0 },
          { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 },
          { value: 'all', label: 'All', count: total },
        ]}
      />
      <Toolbar search={<SearchInput value={q} onChange={setQ} placeholder="Name, phone or homestay" />} />

      <DataList
        rows={rows}
        loading={loading}
        error={error}
        emptyTitle={status === 'pending' && !q ? 'Nothing to review' : 'No applications found'}
        onRowClick={(a) => setParams({ open: a._id })}
        columns={[
          {
            key: 'homestay',
            header: 'Homestay',
            render: (a) => (
              <div className="flex items-center gap-3">
                <Photo a={a} width={120} className="h-9 w-12" />
                <div>
                  <p className="font-medium text-ink-900">{a.homestayName}</p>
                  <p className="sub">{a.location || 'No location'}</p>
                </div>
              </div>
            ),
          },
          { key: 'applicant', header: 'Applicant', render: (a) => <><p className="text-ink-900">{a.fullName}</p>{a.source === 'admin' && <AdminTag />}</> },
          { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', render: (a) => formatPhone(a.contactNumber) },
          { key: 'email', header: 'Email', render: (a) => a.email || <span className="text-ink-500">None</span> },
          { key: 'createdAt', header: 'Submitted', className: 'whitespace-nowrap', render: (a) => fmtShortDate(a.createdAt) },
          { key: 'status', header: 'Status', render: (a) => <ApplicationState status={a.status} /> },
        ]}
        card={(a) => (
          <div className="flex gap-3">
            <Photo a={a} width={160} className="h-14 w-[4.5rem]" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate font-medium text-ink-900">{a.homestayName}</p>
                <ApplicationState status={a.status} />
              </div>
              <p className="truncate text-ink-700">{[a.fullName, a.location].filter(Boolean).join(', ')}</p>
              <p className="sub flex items-center gap-2">{fmtShortDate(a.createdAt)}{a.source === 'admin' && <AdminTag />}</p>
            </div>
          </div>
        )}
      />
      <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />

      <KeepWhileClosing>
        {openId && (
          <ApplicationModal
            key={openId}
            id={openId}
            initialInvite={createdInvite && createdInvite.id === openId ? createdInvite : null}
            onClose={close}
            onChanged={load}
          />
        )}
      </KeepWhileClosing>
      <KeepWhileClosing>{creating && <CreateInviteModal onClose={() => setCreating(false)} onCreated={onCreated} />}</KeepWhileClosing>
    </Page>
  );
}

const Photo = ({ a, width, className }) =>
  a.photos?.[0]?.url ? (
    <img src={cldUrl(a.photos[0].url, width)} loading="lazy" decoding="async" alt="" className={`shrink-0 rounded object-cover ${className}`} />
  ) : (
    <span className={`shrink-0 rounded bg-wash-200 ${className}`} />
  );

const EMPTY_FORM = { fullName: '', homestayName: '', email: '', contactNumber: '', location: '' };

// Admin onboards an owner verified offline: creates the owner account at once
// (so the team can set up the homestay through "Manage portal") and the
// single-use link the owner opens to choose how they sign in.
function CreateInviteModal({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const dirty = useDirty(form);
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
    <Modal
      open
      title="Create owner account"
      onClose={onClose}
      dirty={dirty}
      busy={busy}
      error={error}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="create-owner" className="btn-primary" disabled={busy}>
            {busy ? 'Creating…' : 'Create account'}
          </button>
        </>
      }
    >
      <form id="create-owner" onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-ink-700">
          For owners you have already checked. The account exists straight away, so you can set up their homestay. They choose how to
          sign in with a link you send them next.
        </p>
        <Field label="Owner name">
          <input className="input" value={form.fullName} onChange={set('fullName')} autoComplete="off" required />
        </Field>
        <Field label="Homestay name">
          <input className="input" value={form.homestayName} onChange={set('homestayName')} required />
        </Field>
        <Field label="Phone" hint="10-digit mobile number. The link goes here by WhatsApp or SMS.">
          <input className="input" type="tel" inputMode="numeric" value={form.contactNumber} onChange={set('contactNumber')} required />
        </Field>
        <Field label="Email (optional)">
          <input className="input" type="email" value={form.email} onChange={set('email')} autoComplete="off" />
        </Field>
        <Field label="Location (optional)">
          <input className="input" value={form.location} onChange={set('location')} />
        </Field>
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

  const message = (invite && invite.messages && invite.messages[0]) || (app && app.messages && app.messages[0]);

  // One question at a time: the buttons give way to the confirmation.
  const confirming = confirmReject ? 'reject' : confirmDelete ? 'delete' : '';

  return (
    <Modal open title={app ? app.homestayName : 'Application'} onClose={onClose} wide>
      {!app && !error && <p className="text-ink-500">Loading…</p>}
      {error && <div className="mb-4"><Notice tone="bad">{error}</Notice></div>}
      {app && (
        <div className={`grid grid-cols-1 gap-x-10 gap-y-6 ${invite || message ? 'md:grid-cols-2' : ''}`}>
          <div>
            <Facts
              items={[
                ['Status', <><ApplicationState status={app.status} />{app.source === 'admin' && <span className="ml-2"><AdminTag /></span>}</>],
                [app.source === 'admin' ? 'Created' : 'Submitted', fmtDateTime(app.createdAt)],
                ['Applicant', app.fullName],
                ['Phone', formatPhone(app.contactNumber)],
                ['Email', app.email || 'None'],
                ['Location', app.location || 'None'],
                app.source !== 'admin' && ['Signed in', app.applicant ? 'Yes, when applying' : 'No'],
                app.reviewedAt && ['Reviewed', fmtDateTime(app.reviewedAt)],
                app.status === 'approved' && ['Owner account', accountText(app)],
              ]}
            />

            {app.source !== 'admin' && (
              <>
                <h3 className="mt-5 text-base font-semibold text-ink-900">Photos</h3>
                {app.photos?.length ? (
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {app.photos.map((p, i) => (
                      <a key={p.url} href={p.url} target="_blank" rel="noreferrer" aria-label={`Open photo ${i + 1}`}>
                        <img src={cldUrl(p.url, 400)} loading="lazy" decoding="async" alt="" className="aspect-[4/3] w-full rounded object-cover" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-ink-500">None uploaded.</p>
                )}
              </>
            )}

            {confirming ? (
              <div className="mt-6 rounded-lg bg-wash-50 p-4">
                <p className="text-ink-900">
                  {confirming === 'reject' ? (
                    'Reject this application? The applicant gets a short email.'
                  ) : (
                    <>
                      Delete this application and its photos? This can&apos;t be undone.
                      {app.owner && " The owner's account, homestays and bookings are kept."}
                      {app.status === 'approved' && !app.owner && !app.invite?.usedAt && ' The account link sent to this person will stop working.'}
                    </>
                  )}
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn-danger" disabled={!!busy} onClick={confirming === 'reject' ? () => act('reject') : remove}>
                    {busy === 'reject' ? 'Rejecting…' : busy === 'delete' ? 'Deleting…' : confirming === 'reject' ? 'Reject application' : 'Delete application'}
                  </button>
                  <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => { setConfirmReject(false); setConfirmDelete(false); }}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 flex flex-wrap gap-2">
                {app.status === 'pending' && (
                  <>
                    <button type="button" className="btn-primary" disabled={!!busy} onClick={() => act('approve')}>
                      {busy === 'approve' ? 'Approving…' : 'Approve and send account link'}
                    </button>
                    <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => setConfirmReject(true)}>
                      Reject
                    </button>
                  </>
                )}
                {app.owner?._id && (
                  <>
                    <ManagePortalButton owner={app.owner} onError={setError} />
                    <Link className="btn-secondary" to={`/owners/${app.owner._id}`}>
                      Open owner
                    </Link>
                  </>
                )}
                {app.status === 'approved' && !app.invite?.usedAt && (
                  <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => act('invite')}>
                    {busy === 'invite' ? 'Creating…' : 'New account link'}
                  </button>
                )}
                {canDelete && (
                  <button type="button" className="btn-quiet hover:text-bad" disabled={!!busy} onClick={() => setConfirmDelete(true)}>
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>

          {(invite || message) && (
            <div className="flex flex-col gap-6">
              {invite && <AccountLinkBox invite={invite} phone={app.contactNumber} emailAddress={app.email} />}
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
          )}
        </div>
      )}
    </Modal>
  );
}

// Where an approved application's owner account stands.
function accountText({ owner, invite }) {
  if (owner && owner.claimed !== false) return `Created (${owner.email || owner.fullName})`;
  const expires = invite?.expiresAt && `Link expires ${fmtDateTime(invite.expiresAt)}`;
  if (owner) return ['Set up, not claimed yet.', expires].filter(Boolean).join(' ');
  return expires ? `Link sent. ${expires}` : 'Not created yet';
}
