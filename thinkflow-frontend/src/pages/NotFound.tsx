import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

const NotFound = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="nf">
      <Link to="/" aria-label="ThinkFlow home" style={{ marginBottom: 28 }}>
        <Logo large />
      </Link>
      <div className="nf-code" aria-hidden="true">
        404
      </div>
      <h1>This page slipped out of the notebook.</h1>
      <p>
        The link may be old, or the page moved. Head back home, or jump straight into your
        workspace if you’re signed in.
      </p>
      <div className="nf-actions">
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to home
        </Link>
        {isAuthenticated ? (
          <Link to="/dashboard" className="btn btn-ghost">
            Open workspace
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        ) : (
          <Link to="/login" className="btn btn-ghost">
            Sign in
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
};

export default NotFound;
