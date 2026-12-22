import PeopleList from '../people/PeopleList';
import { listCustomers } from '../../api/adminApi';

export default function Customers() {
  return (
    <PeopleList
      title="Customers"
      subtitle="Registered customers. Bookings made without an account are under Bookings."
      fetcher={listCustomers}
      basePath="/customers"
      extraColumns={[{ key: 'bookings', header: 'Bookings', render: (u) => u.bookingCount }]}
      cardExtra={(u) => `${u.bookingCount} booking${u.bookingCount === 1 ? '' : 's'}`}
    />
  );
}
