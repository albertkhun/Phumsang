import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listHomestayOptions, setHomestayStayTimes, updateSettings } from '../../api/adminApi';
import { Field, Notice } from '../../components/ui';
import { TIME_FIELDS, dayHours, nightHours, overlapWarning } from '../../utils/stayTimes';

// Check-in / check-out times: the common ones for every homestay, and
// separate ones for a homestay that needs them. Bookings already made keep
// the times they were booked with.
export default function StayTimesCard({ initial }) {
  const [common, setCommon] = useState(initial);
  const [homestays, setHomestays] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    listHomestayOptions().then((res) => setHomestays(res.data)).catch((err) => setError(err.message));
  }, []);

  const selected = homestays.find((h) => h._id === selectedId);
  const withOwn = homestays.filter((h) => h.stayTimes);

  const saveOwn = async (homestay, stayTimes) => {
    const res = await setHomestayStayTimes(homestay._id, stayTimes);
    setHomestays((list) => list.map((h) => (h._id === homestay._id ? { ...h, stayTimes: res.data.stayTimes } : h)));
    return res.message;
  };

  const reset = async (homestay) => {
    setError('');
    try {
      await saveOwn(homestay, null);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="card flex flex-col gap-5 p-5" aria-labelledby="stay-times-title">
      <div>
        <h2 id="stay-times-title" className="font-semibold text-lg text-ink-900">Check-in & check-out times</h2>
        <p className="mt-1 text-sm text-ink-500">Guests see these before they book and on their ticket. Bookings already made keep their times.</p>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-ink-900">All homestays</h3>
        <TimesForm
          key="common"
          initial={common}
          saveLabel="Save for all homestays"
          onSave={async (times) => {
            const res = await updateSettings({ stayTimes: times });
            setCommon(res.data.stayTimes);
            return withOwn.length
              ? `Saved. ${withOwn.length} homestay${withOwn.length === 1 ? '' : 's'} with separate times did not change.`
              : 'Saved for all homestays.';
          }}
        />
      </div>

      <div className="border-t border-line pt-5">
        <h3 className="text-sm font-semibold text-ink-900">One homestay</h3>
        <Field label="Homestay" className="mt-3">
          <select className="input" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            <option value="">Choose a homestay</option>
            {homestays.map((h) => (
              <option key={h._id} value={h._id}>
                {h.title}{h.stayTimes ? ' (separate times)' : ''}
              </option>
            ))}
          </select>
        </Field>
        {selected && (
          <TimesForm
            key={selected._id}
            initial={selected.stayTimes || common}
            saveLabel="Save for this homestay"
            onSave={(times) => saveOwn(selected, times)}
          />
        )}
      </div>

      {error && <Notice tone="red">{error}</Notice>}

      {withOwn.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-ink-900">Homestays with separate times</h3>
          <ul className="mt-2 divide-y divide-line">
            {withOwn.map((h) => (
              <li key={h._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 text-sm">
                  <Link to={`/homestays/${h._id}`} className="font-medium text-ink-900 hover:underline">{h.title}</Link>
                  <p className="text-ink-500">Day {dayHours(h.stayTimes)}</p>
                  <p className="text-ink-500">Night {nightHours(h.stayTimes)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary" onClick={() => setSelectedId(h._id)}>Edit</button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      if (selectedId === h._id) setSelectedId('');
                      reset(h);
                    }}
                  >
                    Reset to default
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// Four time pickers. onSave(times) resolves to the message to show.
function TimesForm({ initial, saveLabel, onSave }) {
  const [form, setForm] = useState(() => Object.fromEntries(TIME_FIELDS.map(({ key }) => [key, initial?.[key] || ''])));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const warning = overlapWarning(form);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      setMsg({ tone: 'green', text: await onSave(form) });
    } catch (err) {
      setMsg({ tone: 'red', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {TIME_FIELDS.map(({ key, label }) => (
          <Field key={key} label={label}>
            <input
              className="input"
              type="time"
              required
              value={form[key]}
              onChange={(e) => {
                setMsg(null);
                setForm((f) => ({ ...f, [key]: e.target.value }));
              }}
            />
          </Field>
        ))}
      </div>
      {warning && <Notice tone="amber">{warning}</Notice>}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : saveLabel}</button></div>
    </form>
  );
}
