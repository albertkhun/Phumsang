import PeopleList from '../people/PeopleList';
import { listCustomers } from '../../api/adminApi';

export default function Customers() {
  return (
    <PeopleList
      title="Customer Management"
      subtitle="Registered customers. Bookings made without an account appear under Booking Management."
      fetcher={listCustomers}
      basePath="/customers"
      extraColumns={[{ key: 'bookings', header: 'Bookings', render: (u) => u.bookingCount }]}
      cardExtra={(u) => `${u.bookingCount} booking${u.bookingCount === 1 ? '' : 's'}`}
    />
  );
}
