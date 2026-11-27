import { BookOpen, CircleAlert, LoaderCircle, Star } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Brand({ to = '/' }) {
  return <Link className="brand" to={to} aria-label="KelasKu, beranda">
    <span className="brand-mark"><BookOpen size={23} strokeWidth={2.6} aria-hidden="true" /></span>
    <span>Kelas<span className="brand-accent">Ku</span></span>
  </Link>;
}

export function Avatar({ user, className = '' }) {
  return <span className={`avatar ${className}`} aria-hidden="true">
    {user?.avatar || user?.name?.trim().slice(0, 1) || 'K'}
  </span>;
}

export function Stars({ value, className = '' }) {
  return <span className={`star-count ${className}`}>
    <Star size={18} fill="currentColor" aria-hidden="true" /><span>{value} <span className="sr-only">bintang</span></span>
  </span>;
}

export function ProgressBar({ value, total, label }) {
  return <progress className="progress-bar" value={value} max={total || 1} aria-label={label} />;
}

export function Status({ error, retry, children }) {
  if (error) return <div className="status-panel" role="alert">
    <CircleAlert size={24} aria-hidden="true" />
    <p>{error.message ?? error}</p>
    {retry && <button className="button secondary" type="button" onClick={retry}>Coba lagi</button>}
  </div>;
  return <div className="status-panel" role="status">
    <LoaderCircle className="spinning" size={24} aria-hidden="true" />
    <p>{children || 'Sedang menyiapkan KelasKu…'}</p>
  </div>;
}
