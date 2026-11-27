import { ArrowDownRight, ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Compass, House, LockKeyhole, LogOut, Map, Search, Sparkles, Star, Trophy, UserRound } from 'lucide-react';
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom';
import { useApi } from '../api.js';
import { Avatar, Brand, ProgressBar, Stars, Status } from '../shared.jsx';
import piko from '../assets/piko.webp';
import Arena from './Arena.jsx';

const themes = {
  1: { className: 'lavender', Icon: BookOpen },
  2: { className: 'mint', Icon: Search },
  3: { className: 'peach', Icon: Trophy },
};

function Header({ user, stars }) {
  return <header className="student-header"><div className="student-header-inner">
    <Brand />
    <nav className="student-nav" aria-label="Menu siswa">
      <NavLink to="/" end><House size={18} aria-hidden="true" /> Beranda</NavLink>
      <NavLink to="/belajar"><Map size={18} aria-hidden="true" /> Peta Belajar</NavLink>
      <NavLink to="/bintang"><Trophy size={18} aria-hidden="true" /> Papan Bintang</NavLink>
    </nav>
    <div className="header-account">
      <Stars value={stars ?? '—'} />
      <NavLink className="account-link" to="/profil" aria-label={`Profil ${user.name}`}><Avatar user={user} /><span>{user.name.split(' ')[0]}</span></NavLink>
    </div>
  </div></header>;
}

function LevelArt({ level }) {
  const { Icon, className } = themes[level.id];
  return <div className={`level-art ${className}`} aria-hidden="true">
    <span className="level-art-number">Level {level.id}</span>
    <Sparkles className="art-sparkle" size={23} strokeWidth={1.8} />
    <div className="art-orbit" /><div className="art-icon"><Icon size={43} strokeWidth={2.2} /></div>
    <span className="art-dot" /><span className="art-dash" />
  </div>;
}

function LevelCard({ level, prerequisite }) {
  const finished = level.total > 0 && level.completed === level.total;
  return <article className={`level-card ${level.locked ? 'level-locked' : ''}`}>
    <LevelArt level={level} />
    <div className="level-card-content">
      <h3>{level.title}</h3>
      <p>{level.description}</p>
      <div className="level-card-progress"><span>{level.completed}/{level.total} soal</span><Stars value={level.stars} /></div>
      <ProgressBar value={level.completed} total={level.total} label={`Progres ${level.title}`} />
      {level.locked ? <div className="level-unlock"><LockKeyhole size={16} aria-hidden="true" /> Selesaikan {prerequisite?.title || 'level sebelumnya'}</div> :
        <Link className="button level-action" to={`/belajar/${level.id}`}>{finished ? 'Main lagi' : level.completed ? 'Lanjutkan' : 'Mulai level'} <ArrowRight size={18} aria-hidden="true" /></Link>}
    </div>
  </article>;
}

function LevelGrid({ levels }) {
  return <div className="level-grid">{levels.map((level, index) => <LevelCard key={level.id} level={level} prerequisite={levels[index - 1]} />)}</div>;
}

function Dashboard({ user, progress }) {
  const open = progress.levels.find((level) => !level.locked && level.completed < level.total);
  const next = open?.questions.find((question) => !question.completed);
  const percent = progress.total ? Math.round(progress.completed * 100 / progress.total) : 0;
  return <>
    <div className="dashboard-welcome">
      <p><span className="welcome-dot" /> Kelas {user.className || '4'}</p>
      <h1>Hai, {user.name.split(' ')[0]}! <Sparkles size={30} strokeWidth={2.2} aria-hidden="true" /></h1>
    </div>
    <div className="dashboard-top">
      <section className="student-hero" aria-labelledby="student-hero-title">
        <div className="student-hero-content">
          <h2 id="student-hero-title">Petualangan<br /><em>matematika!</em></h2>
          <p>Susun cerita dari tiga kartu dan lihat angka jadi hidup.</p>
          <Link className="button primary hero-button" to={next ? `/belajar/${open.id}/${next.id}` : '/belajar'}>
            {progress.completed && next ? 'Lanjut belajar' : next ? 'Mulai belajar' : 'Buka peta belajar'} <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
        <div className="hero-art" aria-hidden="true"><span /><img src={piko} alt="" width="960" height="640" /><Sparkles size={30} strokeWidth={1.7} /></div>
      </section>
      <section className="dashboard-progress" aria-labelledby="dashboard-progress-title">
        <div className="dashboard-progress-heading"><div><span>Perjalananmu</span><h2 id="dashboard-progress-title">Progres belajar</h2></div><div className="dashboard-progress-icon"><Compass size={24} aria-hidden="true" /></div></div>
        <div className="dashboard-stat"><strong>{percent}<small>%</small></strong><span>{progress.completed} dari {progress.total} soal selesai</span></div>
        <ProgressBar value={progress.completed} total={progress.total} label="Progres belajar keseluruhan" />
        <div className="dashboard-progress-bottom"><Stars value={progress.stars} /><span>Bintang terkumpul</span></div>
      </section>
    </div>
    <section className="level-section" aria-labelledby="dashboard-levels">
      <div className="section-heading"><div><h2 id="dashboard-levels">Peta Belajar</h2><p>Satu cerita membawa kamu ke tantangan berikutnya.</p></div><Link className="text-link dashboard-map-link" to="/belajar">Lihat peta <ArrowDownRight size={18} aria-hidden="true" /></Link></div>
      <LevelGrid levels={progress.levels} />
    </section>
  </>;
}

function LevelMap({ progress }) {
  return <>
    <div className="student-page-heading">
      <div className="page-icon"><Map size={29} aria-hidden="true" /></div>
      <div><h1>Peta Belajar</h1><p>Pilih level dan jelajahi cerita baru.</p></div>
    </div>
    <LevelGrid levels={progress.levels} />
  </>;
}

function LevelDetail({ progress }) {
  const { levelId } = useParams();
  const level = progress.levels.find((item) => String(item.id) === levelId);
  if (!level) return <NotFound />;
  const next = level.questions.find((question) => !question.completed);
  const theme = themes[level.id];
  return <>
    <Link className="back-link" to="/belajar"><ArrowLeft size={19} aria-hidden="true" /> Peta Belajar</Link>
    <div className={`level-banner ${theme.className}`}>
      <LevelArt level={level} />
      <div><p>Level {level.id}</p><h1>{level.title}</h1><p>{level.description}</p></div>
      <span className="level-banner-count">{level.completed}/{level.total} selesai</span>
    </div>
    {level.locked ? <div className="empty-card"><LockKeyhole size={27} aria-hidden="true" /><h2>Level ini masih terkunci</h2><p>Selesaikan level sebelumnya untuk membuka cerita di sini.</p></div> :
      <section className="question-list" aria-labelledby="level-questions">
        <h2 id="level-questions">Pilih tantangan</h2>
        {level.questions.map((question, index) => <Link key={question.id} className="question-link" to={`/belajar/${level.id}/${question.id}`}>
          <span className={`question-index ${question.completed ? 'done' : ''}`}>{question.completed ? <><span className="sr-only">Selesai</span><Check size={20} aria-hidden="true" /></> : index + 1}</span>
          <span className="question-name"><strong>{question.title}</strong><span>{question.completed ? 'Sudah selesai' : question.id === next?.id ? 'Siap dimainkan' : `Soal ${index + 1}`}</span></span>
          <ChevronRight size={22} aria-hidden="true" />
        </Link>)}
      </section>}
  </>;
}

function Leaderboard({ user }) {
  const { data, error, retry } = useApi('/student/leaderboard');
  if (!data) return <Status error={error} retry={retry}>Sedang menghitung bintang…</Status>;
  const entries = data.entries;
  return <>
    <div className="student-page-heading">
      <div className="page-icon gold"><Trophy size={29} aria-hidden="true" /></div>
      <div><h1>Papan Bintang</h1><p>Rayakan setiap langkah belajar bersama teman sekelas.</p></div>
    </div>
    {entries.length > 0 ? <>
      <div className="star-podium" aria-label="Tiga peraih bintang terbanyak">
        {entries.slice(0, 3).map((entry, index) => <div className={`podium-card podium-${index + 1}`} key={entry.id}>
          <span className="podium-rank">#{entry.rank}</span><Avatar user={entry} /><strong>{entry.name}</strong><Stars value={entry.stars} />
        </div>)}
      </div>
      <ol className="ranking-list">{entries.map((entry) => <li key={entry.id} className={entry.id === user.id ? 'current-rank' : ''}>
        <strong className="rank-number">{entry.rank}</strong><Avatar user={entry} /><span className="rank-name">{entry.name} {entry.id === user.id && <small>Kamu</small>}</span><Stars value={entry.stars} />
      </li>)}</ol>
    </> : <div className="empty-card"><Star size={26} aria-hidden="true" /><p>Bintang kelasmu akan muncul di sini.</p></div>}
  </>;
}

function Profile({ user, progress, onLogout }) {
  return <>
    <div className="student-page-heading"><div className="page-icon"><UserRound size={29} aria-hidden="true" /></div><div><h1>Profilku</h1><p>Lihat seberapa jauh kamu sudah menjelajah.</p></div></div>
    <div className="profile-grid">
      <section className="profile-card" aria-label="Akun siswa"><Avatar user={user} /><h2>{user.name}</h2><p>Kelas {user.className || '4'}</p>
        <div className="profile-stats"><Stars value={progress.stars} /><span><Check size={18} aria-hidden="true" /> {progress.completed}/{progress.total} soal</span></div>
        <button type="button" className="button secondary" onClick={onLogout}><LogOut size={18} aria-hidden="true" /> Keluar</button>
      </section>
      <section className="profile-levels"><h2>Pencapaian level</h2>{progress.levels.map((level) => <div key={level.id} className="profile-level">
        <div><span>{level.title}</span><strong>{level.completed}/{level.total}</strong></div>
        <ProgressBar value={level.completed} total={level.total} label={`Progres ${level.title}`} />
      </div>)}</section>
    </div>
  </>;
}

function NotFound() {
  return <div className="empty-card"><Compass size={28} aria-hidden="true" /><h1>Halaman belum ditemukan</h1><Link className="button primary" to="/belajar">Kembali ke peta <ArrowRight size={19} aria-hidden="true" /></Link></div>;
}

export default function StudentApp({ user, onLogout }) {
  const { data, error, retry, refresh } = useApi('/student/progress');
  return <div className="student-app">
    <Header user={user} stars={data?.stars} />
    <main id="konten" className="student-main" tabIndex={-1}>
      {!data ? <Status error={error} retry={retry}>Sedang membuka peta belajarmu…</Status> :
        <Routes>
          <Route index element={<Dashboard user={user} progress={data} />} />
          <Route path="belajar" element={<LevelMap progress={data} />} />
          <Route path="belajar/:levelId" element={<LevelDetail progress={data} />} />
          <Route path="belajar/:levelId/:questionId" element={<Arena progress={data} onProgress={refresh} />} />
          <Route path="bintang" element={<Leaderboard user={user} />} />
          <Route path="profil" element={<Profile user={user} progress={data} onLogout={onLogout} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>}
    </main>
    <footer className="student-footer"><span>KelasKu</span><span>Matematika · Kelas 4 SD</span></footer>
  </div>;
}
