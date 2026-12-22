import { useState } from 'react';
import { useNotifications } from '../../context/NotificationContext';
import NotificationItem from '../../components/notifications/NotificationItem';
import PushAlertsToggle from '../../components/notifications/PushAlertsToggle';
import EmptyState from '../../components/common/EmptyState';
import Icon from '../../components/common/Icon';
import { Page, FilterPills } from '../../components/ui';
import { ListSkeleton } from '../../components/common/Skeleton';

export default function Notifications() {
  const { items, unreadCount, hasMore, loading, markRead, markAllRead, loadMore } = useNotifications();
  const [filter, setFilter] = useState('all');
  const shown = filter === 'unread' ? items.filter((n) => !n.readAt) : items;

  return (
    <Page
      title="Notifications"
      subtitle={unreadCount ? `${unreadCount} unread` : 'All caught up'}
      actions={
        <button onClick={markAllRead} disabled={!unreadCount} className="btn-secondary">
          <Icon name="done_all" />
          Mark all read
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <FilterPills
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: 'Unread', count: unreadCount },
            ]}
          />

          <div className="mt-4">
            {loading && items.length === 0 && <ListSkeleton rows={6} mobile />}
            {!loading && shown.length === 0 && (
              <EmptyState icon="notifications" title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'} />
            )}
            {shown.length > 0 && (
              <div className="card divide-y divide-line overflow-hidden">
                {shown.map((n) => (
                  <NotificationItem key={n._id} n={n} onOpen={(x) => !x.readAt && markRead(x._id)} />
                ))}
              </div>
            )}
          </div>

          {hasMore && filter === 'all' && (
            <button onClick={loadMore} disabled={loading} className="btn-ghost mt-4">
              <Icon name="expand_more" />
              {loading ? 'Loading' : 'Load older'}
            </button>
          )}
        </div>

        <div>
          <PushAlertsToggle />
        </div>
      </div>
    </Page>
  );
}
