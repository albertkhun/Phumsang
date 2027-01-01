import PeopleList from '../people/PeopleList';
import { listOwners } from '../../api/adminApi';
import { Status } from '../../components/ui';
import ManagePortalButton from '../../components/owners/ManagePortalButton';

const PLAN_FILTER = {
  param: 'plan',
  label: 'Plan',
  options: [{ value: 'all', label: 'Any' }, { value: 'basic', label: 'Basic' }, { value: 'pro', label: 'Pro' }],
};
const planName = (u) => (u.plan === 'pro' ? 'Pro' : 'Basic');
const notClaimed = (u) => u.claimed === false && <Status tone="warn">Not claimed yet</Status>;

export default function Owners() {
  return (
    <PeopleList
      title="Owners"
      fetcher={listOwners}
      basePath="/owners"
      extraFilters={PLAN_FILTER}
      extraColumns={[
        {
          key: 'homestays',
          header: 'Homestays',
          className: 'min-w-[11rem]',
          render: (u) =>
            u.homestays?.length ? u.homestays.map((h) => <p key={h._id}>{h.title}</p>) : <span className="text-ink-500">None yet</span>,
        },
        { key: 'plan', header: 'Plan', render: (u) => <><p>{planName(u)}</p>{notClaimed(u)}</> },
      ]}
      rowActions={(u, onError) => <ManagePortalButton owner={u} onError={onError} className="btn-row" />}
      cardExtra={(u) => (
        <>
          <p>{(u.homestays || []).map((h) => h.title).join(', ') || 'No homestay yet'}</p>
          <p>{planName(u)} plan {notClaimed(u)}</p>
        </>
      )}
    />
  );
}
