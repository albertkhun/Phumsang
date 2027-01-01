import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listHomestayOptions, setHomestayStayTimes, updateSettings } from '../../api/adminApi';
import { Field, Notice } from '../../components/ui';
import SettingsGroup from './SettingsGroup';
import { TIME_FIELDS, dayHours, nightHours, overlapWarning } from '../../utils/stayTimes';

// Check-in / check-out times: the common ones for every homestay, and
// separate ones for a homestay that needs them. Bookings already made keep
// the times they were booked with.
export default function StayTimesForm({ initial }) {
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
    <SettingsGroup title="Check-in and check-out" note="Guests see these before they book and on their ticket. Bookings already made keep their times.">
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

      <div className="border-t border-line pt-5">
        <Field label="Separate times for one homestay" className="max-w-xs">
          <select className="input" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            <option value="">Choose a homestay</option>
            {homestays.map((h) => (
              <option key={h._id} value={h._id}>
                {h.title}{h.stayTimes ? ' (has its own times)' : ''}
              </option>
            ))}
          </select>
        </Field>
        {selected && (
          <div className="mt-4">
            <TimesForm
              key={selected._id}
              initial={selected.stayTimes || common}
              saveLabel={`Save for ${selected.title}`}
              onSave={(times) => saveOwn(selected, times)}
            />
          </div>
        )}
        {error && <div className="mt-4"><Notice tone="bad">{error}</Notice></div>}
        {withOwn.length > 0 && (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {withOwn.map((h) => (
              <li key={h._id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <Link to={`/homestays/${h._id}`} className="link">{h.title}</Link>
                  <p className="sub">Day {dayHours(h.stayTimes)}</p>
                  <p className="sub">Night {nightHours(h.stayTimes)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-row" onClick={() => setSelectedId(h._id)}>Edit</button>
                  <button
                    type="button"
                    className="btn-row"
                    onClick={() => {
                      if (selectedId === h._id) setSelectedId('');
                      reset(h);
                    }}
                  >
                    Use the common times
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SettingsGroup>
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
      setMsg({ tone: 'ok', text: await onSave(form) });
    } catch (err) {
      setMsg({ tone: 'bad', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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
      {warning && <Notice tone="warn">{warning}</Notice>}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : saveLabel}</button></div>
    </form>
  );
}
