import PeopleList from '../people/PeopleList';
import { listCustomers } from '../../api/adminApi';

export default function Customers() {
  return (
    <PeopleList
      title="Customers"
      subtitle="People with an account. Guests who booked without one appear only under Bookings."
      fetcher={listCustomers}
      basePath="/customers"
      extraColumns={[{ key: 'bookings', header: 'Bookings', num: true, render: (u) => u.bookingCount }]}
      cardExtra={(u) => `${u.bookingCount} booking${u.bookingCount === 1 ? '' : 's'}`}
    />
  );
}
