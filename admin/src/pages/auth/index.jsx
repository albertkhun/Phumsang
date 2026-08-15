import Responsive from '../../components/common/Responsive';
import LoginDesktop from './LoginDesktop';
import LoginMobile from './LoginMobile';

export default function Login() {
  return <Responsive desktop={LoginDesktop} mobile={LoginMobile} />;
}
