import { CSSProperties } from 'react';

interface LogoProps {
  large?: boolean;
  className?: string;
}

const Logo = ({ large = false, className = '' }: LogoProps) => (
  <span className={`logo${large ? ' logo--lg' : ''}${className ? ` ${className}` : ''}`}>
    <svg className="logo-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0C0E11" />
      <rect x="1" y="1" width="30" height="30" rx="8.5" stroke="#E9A35B" strokeOpacity=".45" />
      <path
        d="M7 13.5c2.6-4.2 5.2-4.2 7.8 0s5.2 4.2 7.8 0"
        stroke="#F4F0E6"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M9 19.6c2.2-3.2 4.4-3.2 6.6 0s4.4 3.2 6.6 0"
        stroke="#E9A35B"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
    <span className="logo-word">
      ThinkFlow<span className="logo-dot">.</span>
    </span>
  </span>
);

export const LogoMark = ({ size = 34, className = '' }: { size?: number; className?: string }) => (
  <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 } as CSSProperties}
  >
    <rect width="32" height="32" rx="9" fill="#0C0E11" />
    <rect x="1" y="1" width="30" height="30" rx="8.5" stroke="#E9A35B" strokeOpacity=".45" />
    <path
      d="M7 13.5c2.6-4.2 5.2-4.2 7.8 0s5.2 4.2 7.8 0"
      stroke="#F4F0E6"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M9 19.6c2.2-3.2 4.4-3.2 6.6 0s4.4 3.2 6.6 0"
      stroke="#E9A35B"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

export default Logo;
