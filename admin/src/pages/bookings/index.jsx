import Responsive from '../../components/common/Responsive';
import BookingsDesktop from './BookingsDesktop';
import BookingsMobile from './BookingsMobile';

export default function Bookings() {
  return <Responsive desktop={BookingsDesktop} mobile={BookingsMobile} />;
}
