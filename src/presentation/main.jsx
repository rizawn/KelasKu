import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import '@fontsource-variable/nunito';
import '@fontsource-variable/plus-jakarta-sans';
import './styles/base.css';
import './styles/student.css';
import './styles/arena.css';
import { api, useApi } from './api.js';
import { Status } from './shared.jsx';
import Login from './Login.jsx';
import StudentApp from './student/StudentApp.jsx';
import TeacherApp from './teacher/TeacherApp.jsx';

function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const session = useApi('/auth/me');
  const [currentUser, setCurrentUser] = useState(undefined);
  const [logoutError, setLogoutError] = useState(null);
  const user = currentUser === undefined ? session.data?.user : currentUser;
  const home = user?.role === 'teacher' ? '/guru' : '/';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  function login(nextUser) {
    setCurrentUser(nextUser);
    navigate(nextUser.role === 'teacher' ? '/guru' : '/', { replace: true });
  }

  async function logout() {
    setLogoutError(null);
    try {
      await api('/auth/logout', { method: 'POST' });
      setCurrentUser(null);
      navigate('/masuk', { replace: true });
    } catch (error) {
      setLogoutError(error);
    }
  }

  if (!session.data) return <main className="boot"><Status error={session.error} retry={session.retry} /></main>;

  return <>
    <a href="#konten" className="skip-link">Langsung ke konten</a>
    {logoutError && <Status error={logoutError} retry={logout} />}
    <Routes>
      <Route path="/masuk" element={user ? <Navigate to={home} replace /> : <Login demo={session.data.demo} onLogin={login} />} />
      <Route path="/guru/*" element={user?.role === 'teacher' ? <TeacherApp user={user} onLogout={logout} /> : <Navigate to={user ? '/' : '/masuk'} replace />} />
      <Route path="/*" element={user?.role === 'student' ? <StudentApp user={user} onLogout={logout} /> : <Navigate to={user ? '/guru' : '/masuk'} replace />} />
    </Routes>
  </>;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
