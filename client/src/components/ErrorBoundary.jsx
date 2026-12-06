import { Component } from 'react';
import { useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';

/**
 * Catches render errors so one broken screen shows a friendly message instead of a blank app.
 * Resets itself when the user navigates to another page.
 */
class Boundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[pulse] Page crashed:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="center-page" role="alert">
        <Logo />
        <h1 className="display-md">Something went wrong.</h1>
        <p className="muted">This screen hit an error. Try again, or head back to the map.</p>
        <div className="hero__cta">
          <button type="button" className="btn btn--volt" onClick={() => window.location.reload()}>
            Reload
          </button>
          <a href="/explore" className="btn btn--ghost">Back to the map</a>
        </div>
      </div>
    );
  }
}

export default function ErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <Boundary key={pathname}>{children}</Boundary>;
}
