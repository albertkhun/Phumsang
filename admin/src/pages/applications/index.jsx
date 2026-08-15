import Responsive from '../../components/common/Responsive';
import ApplicationsDesktop from './ApplicationsDesktop';
import ApplicationsMobile from './ApplicationsMobile';

export default function Applications() {
  return <Responsive desktop={ApplicationsDesktop} mobile={ApplicationsMobile} />;
}
