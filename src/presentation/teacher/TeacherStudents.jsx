import { Activity, CircleAlert, CircleCheck, ChevronRight, Download, Plus, Star, Trash2, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { constraintLabels, EmptyState, formatActivity, PageHeading, percent, ProgressBar, ResourceStatus, useTeacherData } from './teacherShared.jsx'

export function StudentList() {
  const resource = useTeacherData('/teacher/students')
  const [className, setClassName] = useState('')
  const [search, setSearch] = useState('')
  const [showBulk, setShowBulk] = useState(false)
  const [notice, setNotice] = useState('')
  const students = resource.data?.students || []
  const classes = [...new Set(students.map((student) => student.className))].sort()
  const query = search.trim().toLowerCase()
  const shown = students.filter((student) => (!className || student.className === className) && `${student.name} ${student.username}`.toLowerCase().includes(query))

  return <>
    <PageHeading title="Daftar siswa" description="Lihat kegiatan belajar dan kelola akun siswa kelas 4." actions={<>
      <button className="teacher-button" type="button" disabled={!shown.length} onClick={() => downloadStudents(shown)}><Download size={18} /> Ekspor CSV</button>
      <button className="teacher-button teacher-primary" type="button" aria-expanded={showBulk} onClick={() => { setShowBulk(true); setNotice('') }}><UserPlus size={18} /> Tambah siswa</button>
    </>} />
    {notice && <p role="status" className="teacher-status teacher-status-success"><CircleCheck size={18} />{notice}</p>}
    {showBulk && <BulkStudents onClose={() => setShowBulk(false)} onCreated={(count) => {
      resource.refresh()
      setNotice(`${count} akun siswa berhasil dibuat.`)
      setShowBulk(false)
    }} />}
    <section className="teacher-panel teacher-table-panel">
      <div className="teacher-filter-row">
        <label>Kelas<select value={className} onChange={(event) => setClassName(event.target.value)}><option value="">Semua kelas</option>{classes.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>Cari siswa<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nama atau nama pengguna" /></label>
        {resource.data && <span>{shown.length} siswa</span>}
      </div>
      <ResourceStatus resource={resource} message="Memuat daftar siswa…" />
      {resource.data && (shown.length ? <table className="teacher-table teacher-student-table">
        <thead><tr><th scope="col">Siswa</th><th scope="col">Kelas</th><th scope="col">Soal tuntas</th><th scope="col">Bintang</th><th scope="col">Aktivitas terakhir</th><th scope="col">Aksi</th></tr></thead>
        <tbody>{shown.map((student) => <tr key={student.id}>
          <td data-label="Siswa"><Link className="teacher-cell-title" to={`/guru/siswa/${student.id}`}><StudentAvatar student={student} /><span>{student.name}<small>{student.username}</small></span></Link></td>
          <td data-label="Kelas"><span className="teacher-pill">{student.className}</span></td>
          <td data-label="Soal tuntas">{student.completed}/{student.total}</td>
          <td data-label="Bintang"><span className="teacher-inline"><Star size={16} className="teacher-star" />{student.stars}</span></td>
          <td data-label="Aktivitas terakhir">{formatActivity(student.lastActive)}</td>
          <td data-label="Aksi"><Link className="teacher-text-link" to={`/guru/siswa/${student.id}`} aria-label={`Lihat analitik ${student.name}`}>Analitik <ChevronRight size={16} /></Link></td>
        </tr>)}</tbody>
      </table> : <EmptyState title="Siswa tidak ditemukan" description="Coba ubah filter atau tambahkan akun siswa." />)}
    </section>
  </>
}

function StudentAvatar({ student }) {
  return <span className="teacher-account-avatar" aria-hidden="true">{student.name[0]}</span>
}

function downloadStudents(students) {
  const escape = (value) => {
    const str = String(value ?? '')
    const safe = /^\s*[=+\-@]|^[\t\r\n]/u.test(str) ? `'${str}` : str
    return `"${safe.replaceAll('"', '""')}"`
  }
  const rows = [
    ['Nama', 'Nama pengguna', 'Kelas', 'Soal tuntas', 'Jumlah soal', 'Bintang', 'Aktivitas terakhir'],
    ...students.map((student) => [student.name, student.username, student.className, student.completed, student.total, student.stars, student.lastActive]),
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map((row) => row.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'siswa-kelasku.csv'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

const blankStudent = () => ({ name: '', username: '', className: '4A', password: '' })

function BulkStudents({ onClose, onCreated }) {
  const [students, setStudents] = useState(() => [blankStudent()])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      await api('/teacher/students/bulk', { method: 'POST', body: { students } })
      onCreated(students.length)
    } catch (requestError) {
      setError(requestError.message)
      setPending(false)
    }
  }

  function update(index, field, value) {
    setStudents((current) => current.map((student, row) => row === index ? { ...student, [field]: value } : student))
  }

  return <form className="teacher-panel teacher-form-panel teacher-bulk" onSubmit={submit}>
    <header className="teacher-panel-heading">
      <div><h2>Buat akun siswa</h2><p>Isi satu baris untuk setiap akun yang ingin dibuat.</p></div>
      <button className="teacher-button teacher-icon-button" disabled={pending} type="button" aria-label="Tutup formulir tambah siswa" onClick={onClose}><X size={19} /></button>
    </header>
    {students.map((student, index) => <fieldset key={index} className="teacher-editor-card" disabled={pending}>
      <legend>Siswa {index + 1}</legend>
      <div className="teacher-bulk-fields">
        <label>Nama lengkap<input required maxLength={70} autoComplete="off" value={student.name} onChange={(event) => update(index, 'name', event.target.value)} /></label>
        <label>Nama pengguna<input required minLength={3} maxLength={32} autoCapitalize="none" autoComplete="off" value={student.username} onChange={(event) => update(index, 'username', event.target.value)} /></label>
        <label>Kelas<input required maxLength={24} value={student.className} onChange={(event) => update(index, 'className', event.target.value)} /></label>
        <label>Kata sandi awal<input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={student.password} onChange={(event) => update(index, 'password', event.target.value)} /></label>
        {students.length > 1 && <button type="button" className="teacher-button teacher-icon-button teacher-button-danger" aria-label={`Hapus baris siswa ${index + 1}`} onClick={() => setStudents((current) => current.filter((_, row) => row !== index))}><Trash2 size={17} /></button>}
      </div>
    </fieldset>)}
    {error && <p role="alert" className="teacher-status teacher-status-error">{error}</p>}
    <div className="teacher-actions">
      <button className="teacher-button" type="button" disabled={pending || students.length >= 100} onClick={() => setStudents((current) => [...current, blankStudent()])}><Plus size={18} /> Tambah baris</button>
      <button className="teacher-button teacher-primary" type="submit" disabled={pending}><UserPlus size={18} /> {pending ? 'Membuat akun…' : `Buat ${students.length} akun`}</button>
    </div>
  </form>
}

export function StudentDetails() {
  const { id } = useParams()
  const resource = useTeacherData(`/teacher/students/${encodeURIComponent(id)}`)
  const data = resource.data
  const mostFrequent = data?.constraints.reduce((most, item) => item.failed > (most?.failed || 0) ? item : most, null)

  return <>
    <PageHeading title={data?.student.name || 'Analitik siswa'} description={data && `${data.student.className} · ${data.student.username}`} back={{ to: '/guru/siswa', label: 'Daftar siswa' }} />
    <ResourceStatus resource={resource} message="Memuat analitik siswa…" />
    {data && <>
      <div className="teacher-metric-grid teacher-metric-grid-three">
        <article className="teacher-panel teacher-metric"><span className="teacher-metric-icon teacher-tone-blue"><CircleCheck size={21} /></span><span>Soal tuntas</span><strong>{data.student.completed}/{data.student.total}</strong></article>
        <article className="teacher-panel teacher-metric"><span className="teacher-metric-icon teacher-tone-orange"><Star size={21} /></span><span>Bintang</span><strong>{data.student.stars}</strong></article>
        <article className="teacher-panel teacher-metric"><span className="teacher-metric-icon teacher-tone-green"><Activity size={21} /></span><span>Percobaan</span><strong>{data.student.attempts ?? data.attempts.length}</strong></article>
      </div>
      <div className="teacher-overview-grid">
        <section className="teacher-panel">
          <header className="teacher-panel-heading"><div><h2>Pemahaman siswa</h2><p>Jumlah percobaan yang memenuhi setiap kriteria.</p></div></header>
          <div className="teacher-chart">{data.constraints.map((item) => <div className="teacher-chart-row" key={item.id}>
            <div><span><b>{item.id}</b> {item.label || constraintLabels[item.id]}</span><strong>{item.total - item.failed}/{item.total}</strong></div>
            <ProgressBar value={percent(item.total - item.failed, item.total)} label={item.label || constraintLabels[item.id]} />
          </div>)}</div>
          {mostFrequent?.failed > 0 && <p className="teacher-insight">Kendala paling sering adalah <strong>{(mostFrequent.label || constraintLabels[mostFrequent.id]).toLowerCase()}</strong>, muncul pada {mostFrequent.failed} percobaan.</p>}
        </section>
        <section className="teacher-panel">
          <header className="teacher-panel-heading"><div><h2>Soal yang perlu dibahas</h2><p>Pantau soal yang masih sulit setelah beberapa percobaan.</p></div></header>
          {data.impasses.length === 0 ? <EmptyState title="Belum ada soal yang memerlukan tindak lanjut" /> : <ul className="teacher-information-list">
            {data.impasses.map((item) => <li key={item.questionId}>
              <span className="teacher-list-marker teacher-list-marker-warn"><CircleAlert size={17} /></span>
              <div><strong>{item.questionTitle}</strong><small>Belum tuntas</small></div>
              <strong>{item.failedCount} kali</strong>
            </li>)}
          </ul>}
        </section>
      </div>
      <section className="teacher-panel teacher-table-panel teacher-attempts">
        <header className="teacher-panel-heading"><div><h2>Riwayat percobaan</h2><p>C1–C5 menunjukkan kriteria yang diperiksa di setiap jawaban.</p></div></header>
        {data.attempts.length === 0 ? <EmptyState title="Siswa belum mengirim jawaban" /> : <table className="teacher-table">
          <thead><tr><th scope="col">Soal</th><th scope="col">Hasil</th><th scope="col">Kriteria</th><th scope="col">Waktu</th></tr></thead>
          <tbody>{data.attempts.map((attempt) => <tr key={attempt.id}>
            <td data-label="Soal"><strong>{attempt.questionTitle}</strong></td>
            <td data-label="Hasil"><span className={`teacher-pill ${attempt.correct ? 'teacher-pill-ok' : 'teacher-pill-warn'}`}>{attempt.correct ? 'Tuntas' : 'Perlu latihan'}</span></td>
            <td data-label="Kriteria"><div className="teacher-constraint-tags">{Object.keys(constraintLabels).map((constraint) => {
              const passed = attempt.constraints[constraint]
              const detail = `${constraint} ${constraintLabels[constraint]} · ${passed ? 'Terpenuhi' : 'Perlu latihan'}`
              return <span key={constraint} title={detail} aria-label={detail} className={`teacher-pill ${passed ? 'teacher-pill-ok' : 'teacher-pill-warn'}`}>{constraint} {passed ? '✓' : '×'}</span>
            })}</div></td>
            <td data-label="Waktu"><time dateTime={attempt.createdAt}>{formatActivity(attempt.createdAt)}</time></td>
          </tr>)}</tbody>
        </table>}
      </section>
    </>}
  </>
}
