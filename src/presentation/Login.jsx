import { useState } from 'react';
import { ArrowRight, BookOpen, Eye, EyeOff, GraduationCap, KeyRound, Sparkles, UserRound } from 'lucide-react';
import { Brand } from './shared.jsx';
import { api } from './api.js';
import piko from './assets/piko.webp';

export default function Login({ demo, onLogin }) {
  const [role, setRole] = useState('student');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const student = role === 'student';

  async function signIn(mode) {
    setError('');
    setPending(mode);
    try {
      const path = mode === 'demo' ? '/auth/demo' : '/auth/login';
      const body = mode === 'demo' ? { role } : { role, username: username.trim(), password };
      const { user } = await api(path, { method: 'POST', body });
      onLogin(user);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(null);
    }
  }

  function switchRole(nextRole) {
    if (role === nextRole) return;
    setRole(nextRole);
    setError('');
    setPassword('');
    setVisible(false);
  }

  return <div className="login-page">
    <header className="login-header"><Brand to="/masuk" /><span><GraduationCap size={19} aria-hidden="true" /> Matematika kelas 4 SD</span></header>
    <main className="login-layout" id="konten" tabIndex={-1}>
      <section className="login-hero" aria-labelledby="login-hero-title">
        <div className="login-hero-copy">
          <p className="login-kicker"><Sparkles size={17} aria-hidden="true" /> Belajar sambil bermain</p>
          <h1 id="login-hero-title">Cerita seru,<br /><em>matematika asyik!</em></h1>
          <p>Susun kartu cerita, pecahkan tantangan angka, dan kumpulkan bintang bersama Piko.</p>
        </div>
        <span className="login-orbit" aria-hidden="true" />
        <img className="login-mascot" src={piko} alt="Piko, pensil kuning yang sedang membaca buku" width="960" height="640" />
        <div className="mascot-caption" aria-hidden="true"><span /> Piko si Teman Belajar</div>
      </section>
      <section className="login-form-panel" aria-labelledby="login-form-title">
        <div className="login-form-content">
          <div className="login-symbol">{student ? <BookOpen size={27} aria-hidden="true" /> : <GraduationCap size={29} aria-hidden="true" />}</div>
          <h2 id="login-form-title">{student ? 'Halo, Penjelajah!' : 'Selamat datang, Guru!'}</h2>
          <p className="login-description">{student ? 'Masuk untuk mulai petualanganmu.' : 'Masuk untuk mengelola kelas dan soal.'}</p>
          <div className="role-picker" aria-label="Masuk sebagai" role="group">
            <button type="button" disabled={!!pending} aria-pressed={student} onClick={() => switchRole('student')}><UserRound size={18} aria-hidden="true" /> Siswa</button>
            <button type="button" disabled={!!pending} aria-pressed={!student} onClick={() => switchRole('teacher')}><GraduationCap size={20} aria-hidden="true" /> Guru</button>
          </div>
          <form className="login-form" onSubmit={(event) => { event.preventDefault(); signIn('password'); }}>
            <label htmlFor="username">Nama pengguna</label>
            <div className="input-wrap"><UserRound size={18} aria-hidden="true" /><input id="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required maxLength={60} placeholder="Nama pengguna dari sekolah" /></div>
            <label htmlFor="password">Kata sandi</label>
            <div className="input-wrap password-wrap"><KeyRound size={18} aria-hidden="true" /><input id="password" type={visible ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} placeholder="Masukkan kata sandi" /><button type="button" aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button primary login-submit" type="submit" disabled={!!pending}>
              {pending === 'password' ? 'Membuka kelas…' : 'Masuk ke KelasKu'} <ArrowRight size={20} aria-hidden="true" />
            </button>
          </form>
          {demo && <button className="button demo-button" type="button" disabled={!!pending} onClick={() => signIn('demo')}>
            <Sparkles size={17} aria-hidden="true" /> {pending === 'demo' ? 'Membuka demo…' : `Coba sebagai ${student ? 'siswa' : 'guru'}`}
          </button>}
        </div>
      </section>
    </main>
  </div>;
}
