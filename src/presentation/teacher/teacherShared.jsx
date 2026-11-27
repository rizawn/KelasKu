import { AlertCircle, ArrowLeft, Inbox } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApi } from '../api.js'

export const levelTitles = ['Penjelajah Cerita', 'Detektif Angka', 'Master Logika']
export const storyTypes = ['Penggabungan', 'Perubahan Bertambah', 'Perubahan Berkurang', 'Perbandingan']
export const constraintLabels = {
  C1: 'Perhitungan', C2: 'Jenis cerita', C3: 'Bilangan', C4: 'Objek dan konsep', C5: 'Struktur kalimat',
}

const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
})

export function formatActivity(date) {
  return date ? dateFormat.format(new Date(date)) : 'Belum aktif'
}

export function percent(part, total) {
  return total ? Math.round(part / total * 100) : 0
}

export function useTeacherData(path) {
  const resource = useApi(path)
  return { ...resource, loading: Boolean(path) && !resource.data && !resource.error }
}

export function PageHeading({ title, description, back, actions }) {
  return (
    <header className="teacher-page-heading">
      <div>
        {back && <Link className="teacher-back" to={back.to}><ArrowLeft size={16} />{back.label}</Link>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="teacher-actions">{actions}</div>}
    </header>
  )
}

export function ResourceStatus({ resource, message = 'Memuat data kelas…' }) {
  if (resource.loading) return <div className="teacher-status" role="status"><span className="teacher-spinner" />{message}</div>
  if (resource.error) return <div className="teacher-status teacher-status-error" role="alert">
    <AlertCircle size={19} />{resource.error.message}<button type="button" onClick={resource.retry} className="teacher-button">Coba lagi</button>
  </div>
  return null
}

export function EmptyState({ title, description }) {
  return <div className="teacher-empty"><Inbox size={24} aria-hidden="true" /><strong>{title}</strong>{description && <p>{description}</p>}</div>
}

export function ProgressBar({ value, label, variant }) {
  return <div className={`teacher-progress-bar ${variant ? `teacher-progress-${variant}` : ''}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
    <span style={{ width: `${value}%` }} />
  </div>
}
