import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getAdminDashboard, listPayments } from '../../api/adminApi';
import { Page, Section, Figures, DataList, Status, Notice } from '../../components/ui';
import { bookingColumns as col, BookingRow } from '../../components/booking/bookingColumns';
import { inr, fmtShortDate } from '../../utils/format';
import { APPLICATION_STATUS, statusOf } from '../../utils/status';
import { CardSkeleton } from '../../components/common/Skeleton';
import Icon from '../../components/common/Icon';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const today = () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [money, setMoney] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    getAdminDashboard()
      .then((res) => setD(res.data))
      .catch((err) => setError(err.message));
    // Refunds and payouts waiting. Only the totals are used, and the page
    // works without them.
    listPayments({ limit: 1 })
      .then((res) => setMoney(res.data.summary))
      .catch(() => {});
  }, []);

  // Work that is waiting for someone, most urgent first.
  const todo = [
    money?.refundDueCount > 0 && {
      text: `${plural(money.refundDueCount, 'refund')} to make in PayU`,
      detail: inr(money.refundDue),
      to: '/payments?payment=refund_due',
      urgent: true,
    },
    d?.pendingApplications > 0 && { text: `${plural(d.pendingApplications, 'partner application')} to review`, to: '/applications' },
    money?.payoutsPendingCount > 0 && {
      text: `${plural(money.payoutsPendingCount, 'owner payout')} to send`,
      detail: inr(money.payoutsPending),
      to: '/payments?payout=pending',
    },
  ].filter(Boolean);

  return (
    <Page title="Dashboard" subtitle={today()}>
      {error && <Notice tone="bad">{error}</Notice>}
      {!d && !error && <CardSkeleton />}
      {d && (
        <div className="flex flex-col gap-4 md:gap-5">
          {todo.length > 0 && (
            <Section title="To do" flush>
              <ul className="divide-y divide-line border-t border-line">
                {todo.map((t) => (
                  <li key={t.to}>
                    <Link to={t.to} className="row flex min-h-[52px] items-center gap-3 px-4 py-2 md:min-h-[48px] md:px-5">
                      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${t.urgent ? 'bg-bad' : 'bg-warn'}`} />
                      <span className={`min-w-0 flex-1 font-medium ${t.urgent ? 'text-bad' : 'text-ink-900'}`}>{t.text}</span>
                      <span className="shrink-0 font-medium text-ink-700">{t.detail}</span>
                      <Icon name="chevron_right" size={20} className="text-ink-500" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Figures
            large
            items={[
              { label: 'Staying today', value: d.todaysBookings, to: '/bookings' },
              { label: 'Upcoming', value: d.upcomingBookings },
              { label: 'Advance collected', value: inr(d.advanceCollected), to: '/payments' },
              { label: 'Live homestays', value: d.activeHomestays, hint: d.inactiveHomestays ? `${d.inactiveHomestays} inactive` : undefined, to: '/homestays' },
            ]}
          />
          {/* Totals to look up now and then, so they stay quiet. */}
          <dl className="grid grid-cols-2 gap-x-8 gap-y-2 px-4 text-ink-500 md:flex md:flex-wrap md:px-5">
            {[
              ['Stays this month', d.monthlyBookings],
              ['All bookings', d.totalBookings],
              ['Owners', d.totalOwners, '/owners'],
              ['Customers', d.totalCustomers, '/customers'],
            ].map(([label, value, to]) => (
              <div key={label} className="flex items-baseline gap-1.5">
                <dt>{to ? <Link to={to} className="hover:text-ink-900 hover:underline">{label}</Link> : label}</dt>
                <dd className="font-semibold text-ink-900">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-1 items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <Section flush title="Recent bookings" actions={<Link to="/bookings" className="link">All bookings</Link>}>
              <DataList
                rows={d.recentBookings}
                emptyTitle="No bookings yet"
                onRowClick={(b) => navigate(`/bookings/${encodeURIComponent(b.bookingId)}`)}
                columns={[col.id, col.guest, col.homestay, col.stay, col.total]}
                card={(b) => <BookingRow b={b} />}
              />
            </Section>

            <Section flush title="Recent applications" actions={<Link to="/applications" className="link">All applications</Link>}>
              {d.recentApplications.length === 0 && <p className="px-4 pb-5 text-ink-500 md:px-5">No applications yet</p>}
              <ul className="divide-y divide-line border-t border-line">
                {d.recentApplications.map((a) => {
                  const s = statusOf(APPLICATION_STATUS, a.status);
                  return (
                    <li key={a._id}>
                      <Link to={`/applications?open=${a._id}`} className="row flex items-start justify-between gap-3 px-4 py-2.5 md:px-5">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink-900">{a.homestayName}</span>
                          <span className="sub block truncate">{[a.fullName, a.location].filter(Boolean).join(', ')}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <Status tone={s.tone}>{s.label}</Status>
                          <span className="sub mt-0.5 block">{fmtShortDate(a.createdAt)}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Section>
          </div>
        </div>
      )}
    </Page>
  );
}
