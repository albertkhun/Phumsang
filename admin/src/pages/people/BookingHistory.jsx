import { useNavigate } from 'react-router-dom';
import { DataList, Section } from '../../components/ui';
import { bookingColumns as col, BookingRow } from '../../components/booking/bookingColumns';

export default function BookingHistory({ bookings, showCustomer = false, title = 'Bookings', actions }) {
  const navigate = useNavigate();
  return (
    <Section flush title={title} actions={actions}>
      <DataList
        rows={bookings}
        emptyTitle="No bookings yet"
        onRowClick={(b) => navigate(`/bookings/${encodeURIComponent(b.bookingId)}`)}
        columns={[col.id, showCustomer ? col.guest : col.homestay, col.stay, col.total, col.status]}
        card={(b) => <BookingRow b={b} />}
      />
    </Section>
  );
}
