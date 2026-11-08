import { useState } from 'react';
import { useNotifications } from '../../context/NotificationContext';
import NotificationItem from '../../components/notifications/NotificationItem';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

export default function Notifications() {
  const { items, unreadCount, hasMore, loading, markRead, markAllRead, loadMore } = useNotifications();
  const [filter, setFilter] = useState('all');
  const shown = filter === 'unread' ? items.filter((n) => !n.readAt) : items;

  return (
    <div className="px-5 py-6 md:px-10 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ink-900 md:text-3xl">Notifications</h1>
          <p className="mt-1 text-ink-500">{unreadCount} unread</p>
        </div>
        <button
          onClick={markAllRead}
          disabled={!unreadCount}
          className="rounded-full bg-lake-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          Mark all as read
        </button>
      </div>

      <div className="mt-5 flex gap-2">
        {['all', 'unread'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-2 text-sm font-medium capitalize ${
              filter === f ? 'bg-lake-600 text-white' : 'bg-white text-ink-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="mt-5 max-w-3xl divide-y divide-ink-500/10 overflow-hidden rounded-xl ring-1 ring-ink-500/10">
        {loading && items.length === 0 && <Loader label="Loading notifications..." />}
        {!loading && shown.length === 0 && <EmptyState title="No notifications" />}
        {shown.map((n) => (
          <NotificationItem key={n._id} n={n} onOpen={(x) => !x.readAt && markRead(x._id)} />
        ))}
      </div>

      {hasMore && filter === 'all' && (
        <button
          onClick={loadMore}
          disabled={loading}
          className="mt-4 rounded-full bg-white px-5 py-2 text-sm font-medium text-lake-700 ring-1 ring-ink-500/15"
        >
          {loading ? 'Loading…' : 'Load older'}
        </button>
      )}
    </div>
  );
}