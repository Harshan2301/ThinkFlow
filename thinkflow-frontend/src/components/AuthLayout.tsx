import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import Logo from './Logo';
import HeroSignal from './HeroSignal';

interface AuthLayoutProps {
  headline: ReactNode;
  blurb: string;
  points: string[];
  children: ReactNode;
}

const AuthLayout = ({ headline, blurb, points, children }: AuthLayoutProps) => (
  <div className="auth">
    <aside className="auth-art">
      <div className="auth-art-inner">
        <div className="auth-top">
          <Link to="/" aria-label="ThinkFlow home">
            <Logo large />
          </Link>
          <Link to="/" className="auth-home">
            <ArrowLeft size={14} aria-hidden="true" />
            Back to home
          </Link>
        </div>

        <h1 className="auth-headline">{headline}</h1>
        <p className="auth-blurb">{blurb}</p>

        <ul className="auth-points">
          {points.map((point) => (
            <li key={point} className="auth-point">
              <Check size={15} aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>

        <div className="auth-art-foot">Spoken thoughts, set in order</div>
      </div>
      <HeroSignal className="auth-art-signal" />
    </aside>

    <main className="auth-panel">
      <div className="auth-form-wrap">
        <Link to="/" className="auth-mobile-logo" aria-label="ThinkFlow home">
          <Logo />
        </Link>
        {children}
      </div>
    </main>
  </div>
);

export default AuthLayout;
