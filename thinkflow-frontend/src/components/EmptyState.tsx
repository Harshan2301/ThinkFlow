import { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
  className?: string;
}

const EmptyState = ({ icon, title, text, action, className = '' }: EmptyStateProps) => (
  <div className={`empty${className ? ` ${className}` : ''}`}>
    <div className="empty-art" aria-hidden="true">
      <div className="empty-art-inner">{icon}</div>
    </div>
    <h3>{title}</h3>
    <p>{text}</p>
    {action}
  </div>
);

export default EmptyState;
