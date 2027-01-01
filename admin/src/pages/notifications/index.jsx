import { useState } from 'react';
import { useNotifications } from '../../context/NotificationContext';
import NotificationItem from '../../components/notifications/NotificationItem';
import PushAlertsToggle from '../../components/notifications/PushAlertsToggle';
import EmptyState from '../../components/common/EmptyState';
import { Page, Section, Tabs } from '../../components/ui';
import { CardSkeleton } from '../../components/common/Skeleton';

export default function Notifications() {
  const { items, unreadCount, hasMore, loading, markRead, markAllRead, loadMore } = useNotifications();
  const [filter, setFilter] = useState('all');
  const shown = filter === 'unread' ? items.filter((n) => !n.readAt) : items;

  return (
    <Page
      title="Notifications"
      actions={
        <button type="button" onClick={markAllRead} disabled={!unreadCount} className="btn-secondary">
          Mark all read
        </button>
      }
    >
      <div className="grid grid-cols-1 items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          <Tabs
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: 'Unread', count: unreadCount },
            ]}
          />
          {loading && items.length === 0 && <div className="mt-3"><CardSkeleton rows={6} /></div>}
          {!loading && shown.length === 0 && (
            <div className="card mt-3"><EmptyState title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'} /></div>
          )}
          {shown.length > 0 && (
            <div className="card mt-3 divide-y divide-line overflow-hidden">
              {shown.map((n) => (
                <NotificationItem key={n._id} n={n} onOpen={(x) => !x.readAt && markRead(x._id)} />
              ))}
            </div>
          )}
          {hasMore && filter === 'all' && (
            <button type="button" onClick={loadMore} disabled={loading} className="btn-secondary mt-4">
              {loading ? 'Loading…' : 'Load older'}
            </button>
          )}
        </div>

        <Section title="Alerts on this device">
          <PushAlertsToggle />
        </Section>
      </div>
    </Page>
  );
}
