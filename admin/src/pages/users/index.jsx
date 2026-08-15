import Responsive from '../../components/common/Responsive';
import UsersDesktop from './UsersDesktop';
import UsersMobile from './UsersMobile';

export default function Users() {
  return <Responsive desktop={UsersDesktop} mobile={UsersMobile} />;
}
