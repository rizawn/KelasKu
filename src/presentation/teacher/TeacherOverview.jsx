import { Activity, ArrowUpRight, CircleAlert, CircleCheck, GraduationCap, TrendingUp, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { constraintLabels, EmptyState, formatActivity, PageHeading, percent, ProgressBar, ResourceStatus, useTeacherData } from './teacherShared.jsx'

export default function TeacherOverview({ user }) {
  const resource = useTeacherData('/teacher/dashboard')
  const data = resource.data

  return <>
    <PageHeading title="Ringkasan kelas" description={`Selamat datang, ${user.name}. Pantau perkembangan belajar siswa kelas 4.`} />
    <ResourceStatus resource={resource} />
    {data && <>
      <div className="teacher-metric-grid">
        <Metric icon={Users} label="Total siswa" value={data.totalStudents} note="Akun siswa terdaftar" tone="blue" />
        <Metric icon={Activity} label="Siswa aktif" value={data.activeStudents} note="Berlatih dalam 7 hari terakhir" tone="green" />
        <Metric icon={GraduationCap} label="Siswa tamat" value={`${data.completionRate}%`} note="Telah menuntaskan semua soal" tone="violet" />
        <Metric icon={TrendingUp} label="Progres rata-rata" value={`${data.averageProgress}%`} note="Soal tuntas di seluruh kelas" tone="orange" />
      </div>
      <div className="teacher-overview-grid">
        <section className="teacher-panel">
          <div className="teacher-panel-heading"><div><h2>Progres per level</h2><p>Soal yang sudah dituntaskan siswa.</p></div></div>
          <div className="teacher-chart">
            {data.levels.map((level) => <div className="teacher-chart-row" key={level.id}>
              <div><span>{level.title}</span><strong>{level.completed}/{level.total}</strong></div>
              <ProgressBar value={percent(level.completed, level.total)} label={level.title} />
            </div>)}
          </div>
          <Link className="teacher-text-link" to="/guru/soal">Lihat bank soal <ArrowUpRight size={16} /></Link>
        </section>
        <section className="teacher-panel">
          <div className="teacher-panel-heading"><div><h2>Kendala pemahaman</h2><p>Frekuensi kendala dari seluruh percobaan siswa.</p></div></div>
          <div className="teacher-chart">
            {data.constraints.map((item) => <div className="teacher-chart-row" key={item.id}>
              <div><span><b>{item.id}</b> {item.label || constraintLabels[item.id]}</span><strong>{item.failed}/{item.total}</strong></div>
              <ProgressBar value={percent(item.failed, item.total)} label={item.label || constraintLabels[item.id]} variant="attention" />
            </div>)}
          </div>
        </section>
        <section className="teacher-panel">
          <div className="teacher-panel-heading"><div><h2>Siswa yang perlu dibantu</h2><p>Belum menuntaskan soal setelah tiga percobaan atau lebih.</p></div></div>
          {data.impasses.length === 0 ? <EmptyState title="Belum ada siswa yang memerlukan tindak lanjut" /> :
            <ul className="teacher-information-list">
              {data.impasses.map((item, index) => <li key={`${item.id}-${index}`}>
                <span className="teacher-list-marker teacher-list-marker-warn"><CircleAlert size={17} /></span>
                <div><Link to={`/guru/siswa/${item.id}`}>{item.name}</Link><small>{item.className}{item.questionTitle && ` · ${item.questionTitle}`}</small></div>
                <strong>{item.failedCount} kali</strong>
              </li>)}
            </ul>}
        </section>
        <section className="teacher-panel">
          <div className="teacher-panel-heading"><div><h2>Aktivitas terbaru</h2><p>Percobaan terakhir di arena belajar.</p></div></div>
          {data.activity.length === 0 ? <EmptyState title="Kelas belum mulai berlatih" description="Aktivitas akan muncul setelah siswa mengirim jawaban." /> :
            <ul className="teacher-information-list">
              {data.activity.map((item) => <li key={item.id}>
                <span className={`teacher-list-marker ${item.correct ? 'teacher-list-marker-ok' : 'teacher-list-marker-warn'}`}>{item.correct ? <CircleCheck size={17} /> : <CircleAlert size={17} />}</span>
                <div><Link to={`/guru/siswa/${item.studentId}`}>{item.studentName}</Link><small>{item.questionTitle} · {item.correct ? 'Tuntas' : 'Perlu latihan'}</small></div>
                <time dateTime={item.createdAt}>{formatActivity(item.createdAt)}</time>
              </li>)}
            </ul>}
        </section>
      </div>
    </>}
  </>
}

function Metric({ icon: Icon, label, value, note, tone }) {
  return <article className="teacher-metric teacher-panel">
    <span className={`teacher-metric-icon teacher-tone-${tone}`}><Icon size={21} /></span>
    <span>{label}</span>
    <strong>{value}</strong>
    <small>{note}</small>
  </article>
}
