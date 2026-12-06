import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';

export default function NotFound() {
  return (
    <div className="center-page">
      <Logo />
      <h1 className="display-md">Out of bounds.</h1>
      <p className="muted">This page doesn’t exist. The game might have moved.</p>
      <Link to="/explore" className="btn btn--volt">Back to the map</Link>
    </div>
  );
}
