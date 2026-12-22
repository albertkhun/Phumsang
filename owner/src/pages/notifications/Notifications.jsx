import { useState } from 'react';
import { useNotifications } from '../../context/NotificationContext';
import NotificationItem from '../../components/notifications/NotificationItem';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import { ListSkeleton } from '../../components/common/Skeleton';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
];

export default function Notifications() {
  const { items, unreadCount, hasMore, loading, markRead, markAllRead, loadMore } = useNotifications();
  const [filter, setFilter] = useState('all');
  const shown = filter === 'unread' ? items.filter((n) => !n.readAt) : items;

  return (
    <div className="page">
      <PageHeader
        title="Notifications"
        description="New online bookings and cancellations for your homestays"
        actions={
          <button onClick={markAllRead} disabled={!unreadCount} className="btn-secondary">
            Mark all as read
          </button>
        }
      />

      <div className="segmented mt-6" role="tablist" aria-label="Filter notifications">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`segmented-item gap-2 ${filter === f.key ? 'segmented-item-active' : ''}`}
          >
            {f.label}
            {f.key === 'unread' && <span className="font-mono text-xs text-ink-500">{unreadCount}</span>}
          </button>
        ))}
      </div>

      <div className="mt-4 max-w-3xl">
        {loading && items.length === 0 && <div className="mt-6"><ListSkeleton rows={6} mobile /></div>}
        {!loading && shown.length === 0 && (
          <EmptyState title="No notifications" subtitle="You'll be alerted here when guests book online" />
        )}
        {shown.length > 0 && (
          <div className="card divide-y divide-line overflow-hidden">
            {shown.map((n) => (
              <NotificationItem key={n._id} n={n} onOpen={(x) => !x.readAt && markRead(x._id)} />
            ))}
          </div>
        )}
        {hasMore && filter === 'all' && (
          <button onClick={loadMore} disabled={loading} className="btn-secondary mt-4">
            {loading ? 'Loading' : 'Load older'}
          </button>
        )}
      </div>
    </div>
  );
}
