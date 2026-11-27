import { BookOpen, ClipboardList, LayoutDashboard, LogOut, Users } from 'lucide-react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import TeacherOverview from './TeacherOverview.jsx'
import { QuestionEditor, QuestionList } from './TeacherQuestions.jsx'
import { StudentDetails, StudentList } from './TeacherStudents.jsx'
import './teacher.css'

const navigation = [
  { to: '/guru', title: 'Ringkasan', icon: LayoutDashboard },
  { to: '/guru/soal', title: 'Bank soal', icon: ClipboardList },
  { to: '/guru/siswa', title: 'Siswa', icon: Users },
]

export default function TeacherApp({ user, onLogout }) {
  return (
    <div className="teacher-app">
      <aside className="teacher-sidebar">
        <NavLink to="/guru" className="teacher-brand" aria-label="Ringkasan Ruang Guru KelasKu">
          <span className="teacher-brand-icon"><BookOpen size={21} /></span>
          <span><strong>KelasKu</strong><small>Ruang Guru</small></span>
        </NavLink>
        <nav className="teacher-nav" aria-label="Navigasi guru">
          {navigation.map(({ to, title, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/guru'}><Icon size={19} /><span>{title}</span></NavLink>
          ))}
        </nav>
        <div className="teacher-account">
          <span className="teacher-account-avatar" aria-hidden="true">{user.name[0]}</span>
          <div><strong>{user.name}</strong><small>Guru</small></div>
          <button type="button" aria-label="Keluar" title="Keluar" onClick={onLogout}><LogOut size={19} /></button>
        </div>
      </aside>
      <main className="teacher-main" id="konten" tabIndex={-1}>
        <Routes>
          <Route index element={<TeacherOverview user={user} />} />
          <Route path="soal" element={<QuestionList />} />
          <Route path="soal/baru" element={<QuestionEditor key="baru" />} />
          <Route path="soal/:id" element={<QuestionEditor key="edit" />} />
          <Route path="siswa" element={<StudentList />} />
          <Route path="siswa/:id" element={<StudentDetails />} />
          <Route path="*" element={<Navigate to="/guru" replace />} />
        </Routes>
      </main>
    </div>
  )
}
