import { AccountAccess } from '../components/AccountAccess';
import { Dashboard } from '../components/Dashboard';

export default function MobileApp() {
  return <AccountAccess>{props => <Dashboard key={props.profile.kind + props.profile.id} {...props} />}</AccountAccess>;
}
