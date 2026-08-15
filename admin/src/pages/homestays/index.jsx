import Responsive from '../../components/common/Responsive';
import HomestaysDesktop from './HomestaysDesktop';
import HomestaysMobile from './HomestaysMobile';

export default function Homestays() {
  return <Responsive desktop={HomestaysDesktop} mobile={HomestaysMobile} />;
}
