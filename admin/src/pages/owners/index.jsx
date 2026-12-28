import PeopleList from '../people/PeopleList';
import { listOwners } from '../../api/adminApi';
import { Badge } from '../../components/ui';
import ManagePortalButton from '../../components/owners/ManagePortalButton';

const planBadge = (u) => (
  <span className="inline-flex flex-wrap gap-1">
    <Badge tone={u.plan === 'pro' ? 'violet' : 'ink'}>{u.plan === 'pro' ? 'Pro' : 'Basic'}</Badge>
    {u.claimed === false && <Badge tone="amber">Not claimed yet</Badge>}
  </span>
);

export default function Owners() {
  return (
    <PeopleList
      title="Owners"
      subtitle="Approved homestay owners. Change a plan once payment is received outside the app."
      fetcher={listOwners}
      basePath="/owners"
      extraFilters={{ param: 'plan', options: [{ value: 'all', label: 'Any plan' }, { value: 'basic', label: 'Basic' }, { value: 'pro', label: 'Pro' }] }}
      extraColumns={[
        { key: 'homestays', header: 'Homestays', render: (u) => (u.homestays || []).map((h) => h.title).join(', ') || <span className="text-ink-500">None yet</span> },
        { key: 'plan', header: 'Plan', render: planBadge },
      ]}
      rowActions={(u, onError) => <ManagePortalButton owner={u} onError={onError} className="btn-sm-neutral" />}
      cardExtra={(u) => <>{planBadge(u)} <span className="ml-1">{(u.homestays || []).map((h) => h.title).join(', ') || 'No homestay yet'}</span></>}
    />
  );
}
