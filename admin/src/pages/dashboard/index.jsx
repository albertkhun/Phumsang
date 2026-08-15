import Responsive from '../../components/common/Responsive';
import DashboardDesktop from './DashboardDesktop';
import DashboardMobile from './DashboardMobile';

export default function Dashboard() {
  return <Responsive desktop={DashboardDesktop} mobile={DashboardMobile} />;
}
