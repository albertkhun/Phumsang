import PeopleList from '../people/PeopleList';
import { listOwners } from '../../api/adminApi';
import { Badge } from '../../components/ui';

const planBadge = (u) => <Badge tone={u.plan === 'pro' ? 'violet' : 'ink'}>{u.plan === 'pro' ? 'Pro' : 'Basic'}</Badge>;

export default function Owners() {
  return (
    <PeopleList
      title="Owner Management"
      subtitle="Approved homestay owners. Switch plans after payment is received outside the app."
      fetcher={listOwners}
      basePath="/owners"
      extraFilters={{ param: 'plan', options: [{ value: 'all', label: 'Any plan' }, { value: 'basic', label: 'Basic' }, { value: 'pro', label: 'Pro' }] }}
      extraColumns={[
        { key: 'homestays', header: 'Homestays', render: (u) => (u.homestays || []).map((h) => h.title).join(', ') || <span className="text-ink-500">None yet</span> },
        { key: 'plan', header: 'Plan', render: planBadge },
      ]}
      cardExtra={(u) => <>{planBadge(u)} <span className="ml-1">{(u.homestays || []).map((h) => h.title).join(', ') || 'No homestay yet'}</span></>}
    />
  );
}
