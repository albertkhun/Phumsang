import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getCustomer, setUserStatus } from '../../api/adminApi';
import { Page, Figures, Notice, Status, toast } from '../../components/ui';
import { payable } from '../../components/booking/bookingColumns';
import BookingHistory from '../people/BookingHistory';
import { inr, fmtShortDate, formatPhone } from '../../utils/format';
import { CardSkeleton } from '../../components/common/Skeleton';

const back = { to: '/customers', label: 'All customers' };

export default function CustomerDetails() {
  const { id } = useParams();
  const shownId = useRef(id);
  shownId.current = id;
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    getCustomer(id).then((res) => setC(res.data)).catch((err) => setError(err.message));
  }, [id]);
  useEffect(load, [load]);

  const setActive = async (isActive, undo) => {
    try {
      await setUserStatus(id, isActive);
      if (shownId.current === id) load(); // Undo can come after moving on
      toast(isActive ? 'Account activated' : 'Account deactivated', { undo });
    } catch (err) {
      toast(err.message, { error: true });
    }
  };
  const toggle = () => setActive(!c.isActive, () => setActive(c.isActive));

  if (!c) return <Page title="Customer" back={back}>{error ? <Notice tone="bad">{error}</Notice> : <CardSkeleton />}</Page>;
  const live = c.bookings.filter((b) => ['confirmed', 'completed'].includes(b.status));

  return (
    <Page
      back={back}
      title={c.fullName || 'Customer'}
      aside={<Status tone={c.isActive ? 'ok' : 'bad'}>{c.isActive ? 'Active' : 'Deactivated'}</Status>}
      subtitle={
        <>
          <p>{[c.email, formatPhone(c.phone) || 'no phone yet'].filter(Boolean).join(', ')}</p>
          <p>Registered {fmtShortDate(c.createdAt)}</p>
        </>
      }
      actions={
        <button type="button" className="btn-secondary" onClick={toggle}>{c.isActive ? 'Deactivate account' : 'Activate account'}</button>
      }
    >
      <div className="flex flex-col gap-4 md:gap-5">
        {error && <Notice tone="bad">{error}</Notice>}
        <Figures
          items={[
            { label: 'Bookings', value: live.length },
            { label: 'Cancelled', value: c.bookings.filter((b) => b.status === 'cancelled').length },
            { label: 'Booking value', value: inr(live.reduce((s, b) => s + payable(b), 0)) },
          ]}
        />
        <BookingHistory bookings={c.bookings} />
      </div>
    </Page>
  );
}
