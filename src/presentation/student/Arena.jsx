import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Check, CircleHelp, Layers3, Lightbulb, Plus, RotateCcw, Sparkles, Target, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api, useApi } from '../api.js';
import { Stars, Status } from '../shared.jsx';

const constraintLabels = {
  C1: 'Hitungan',
  C2: 'Jenis cerita',
  C3: 'Bilangan',
  C4: 'Benda dalam cerita',
  C5: 'Susunan kalimat',
};

function Slots({ cards, slots, move, remove, result }) {
  return <ol className="composition-slots" aria-label="Urutan kartu ceritamu">
    {slots.map((id, index) => {
      const card = cards.find((entry) => entry.id === id);
      const needsReview = result?.incorrectSlots?.includes(index);
      return <li className={`composition-slot ${card ? 'filled' : ''} ${needsReview ? 'review-slot' : ''}`} key={index}>
        <span className="slot-number">{index + 1}</span>
        <div className="slot-copy">{card?.text || <span>Pilih kartu untuk kotak ini</span>}{needsReview && <small>Periksa kotak ini</small>}</div>
        {card && !result?.correct && <div className="slot-controls">
          {index > 0 && <button type="button" className="slot-icon-button" onClick={() => move(index, index - 1)} aria-label={`Geser kartu ${index + 1} ke atas`} title="Geser ke atas"><ArrowUp size={17} aria-hidden="true" /></button>}
          {index + 1 < slots.length && <button type="button" className="slot-icon-button" onClick={() => move(index, index + 1)} aria-label={`Geser kartu ${index + 1} ke bawah`} title="Geser ke bawah"><ArrowDown size={17} aria-hidden="true" /></button>}
          <button type="button" className="slot-icon-button remove-card" onClick={() => remove(index)} aria-label={`Lepas kartu ${index + 1}`} title="Lepas kartu"><X size={19} aria-hidden="true" /></button>
        </div>}
      </li>;
    })}
  </ol>;
}

function Feedback({ result }) {
  const feedback = useRef(null);
  useEffect(() => {
    if (!result) return;
    feedback.current?.focus({ preventScroll: true });
    feedback.current?.scrollIntoView({ block: 'nearest' });
  }, [result]);

  if (!result) return null;
  return <section className={`arena-feedback ${result.correct ? 'feedback-success' : ''}`} tabIndex={-1} ref={feedback} aria-labelledby="feedback-title">
    <div className="feedback-icon">{result.correct ? <Sparkles size={24} aria-hidden="true" /> : <Lightbulb size={24} aria-hidden="true" />}</div>
    <div className="feedback-copy">
      <h2 id="feedback-title">{result.correct ? 'Ceritamu tepat!' : 'Ayo, coba sekali lagi!'}</h2>
      <p>{result.correct ? result.explanation || result.hint : result.hint}</p>
      {result.correct && result.stars > 0 && <Stars value={`+${result.stars}`} />}
      <ul className="constraint-list" aria-label="Hasil pemeriksaan">
        {Object.entries(constraintLabels).map(([key, label]) => <li className={result.constraints?.[key] ? 'constraint-pass' : 'constraint-review'} key={key}>
          {result.constraints?.[key] ? <Check size={15} aria-hidden="true" /> : <CircleHelp size={15} aria-hidden="true" />}
          <span>{label}<span className="sr-only">{result.constraints?.[key] ? ' tepat' : ' perlu diperiksa'}</span></span>
        </li>)}
      </ul>
    </div>
  </section>;
}

function Challenge({ question, level, onProgress }) {
  const [slots, setSlots] = useState([null, null, null]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [checking, setChecking] = useState(false);
  const used = slots.filter(Boolean).length;
  const frozen = checking || result?.correct;
  const position = level.questions.findIndex((item) => item.id === question.id);
  const next = level.questions[position + 1];

  function changeSlots(nextSlots) {
    if (frozen) return;
    setSlots(nextSlots);
    setResult(null);
    setError(null);
  }

  function place(id) {
    if (used === 3 || slots.includes(id)) return;
    const firstEmpty = slots.indexOf(null);
    changeSlots(slots.map((current, index) => index === firstEmpty ? id : current));
  }

  function move(from, to) {
    changeSlots(slots.map((id, index) => index === from ? slots[to] : index === to ? slots[from] : id));
  }

  async function checkStory() {
    if (used !== 3 || frozen) return;
    setChecking(true);
    setError(null);
    try {
      const attempt = await api(`/student/questions/${encodeURIComponent(question.id)}/attempt`, { method: 'POST', body: { cardIds: slots } });
      setResult(attempt);
      if (attempt.correct) onProgress();
    } catch (error) {
      setError(error.message);
    } finally {
      setChecking(false);
    }
  }

  return <>
    <Link className="back-link" to={`/belajar/${level.id}`}><ArrowLeft size={18} aria-hidden="true" /> {level.title}</Link>
    <div className="arena-header">
      <div>
        <p>Level {level.id} <span>·</span> Soal {position + 1} dari {level.total}</p>
        <h1>{question.title}</h1>
      </div>
      <div className="arena-heading-icon"><BookOpen size={29} aria-hidden="true" /></div>
    </div>
    <div className="arena-grid">
      <div className="arena-composition">
        <section className="challenge-brief" aria-labelledby="challenge-title">
          <div className="challenge-label"><Target size={21} aria-hidden="true" /><h2 id="challenge-title">Misi ceritamu</h2></div>
          <p>{question.instructions}</p>
          <dl className="challenge-details">
            <div><dt>Jenis cerita</dt><dd>{question.storyType}</dd></div>
            <div><dt>Rumus angka</dt><dd className="challenge-expression">{question.expression}</dd></div>
          </dl>
        </section>
        <section className="composition-panel" aria-labelledby="composition-title">
          <div className="arena-panel-heading"><div><h2 id="composition-title">Susun ceritamu</h2><p>Ketuk kartu untuk mengisi kotak.</p></div><span className="slot-count" aria-live="polite">{used}/3 kartu</span></div>
          <fieldset className="composition-fieldset" disabled={checking}>
            <legend className="sr-only">Kotak cerita</legend>
            <Slots cards={question.cards} slots={slots} move={move} remove={(index) => changeSlots(slots.map((id, current) => index === current ? null : id))} result={result} />
          </fieldset>
        </section>
      </div>
      <section className="card-bank" aria-labelledby="card-bank-title">
        <div className="arena-panel-heading"><div><h2 id="card-bank-title">Kartu kalimat</h2><p>{used === 3 ? 'Tiga kartu sudah masuk ke kotak.' : 'Pilih kartu yang cocok dengan misimu.'}</p></div><div className="bank-symbol"><Layers3 size={23} aria-hidden="true" /></div></div>
        <div className="bank-items">
          {question.cards.map((card, index) => {
            const selected = slots.includes(card.id);
            return <button
              type="button"
              className={`sentence-card ${selected ? 'selected' : ''}`}
              key={card.id}
              onClick={() => place(card.id)}
              aria-pressed={selected}
              disabled={!!frozen || used === 3 || selected}
            ><span className="sentence-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span><span>{card.text}</span>{selected ? <Check size={19} aria-hidden="true" /> : <Plus size={19} aria-hidden="true" />}</button>;
          })}
        </div>
      </section>
    </div>
    {error && <p className="form-error attempt-error" role="alert">{error}</p>}
    <Feedback result={result} />
    <div className="arena-actions">
      {result?.correct ?
        <Link className="button primary" to={next ? `/belajar/${level.id}/${next.id}` : '/belajar'}>{next ? 'Soal berikutnya' : 'Kembali ke peta'} <ArrowRight size={20} aria-hidden="true" /></Link> :
        <>
          <button type="button" className="button secondary" disabled={!used || checking} onClick={() => changeSlots([null, null, null])}><RotateCcw size={18} aria-hidden="true" /> Ulangi</button>
          <button type="button" className="button primary" disabled={used !== 3 || checking} onClick={checkStory}><Check size={21} aria-hidden="true" /> {checking ? 'Memeriksa…' : 'Periksa ceritaku'}</button>
        </>}
    </div>
  </>;
}

export default function Arena({ progress, onProgress }) {
  const { levelId, questionId } = useParams();
  const level = progress.levels.find((item) => String(item.id) === levelId);
  const available = level && !level.locked && level.questions.some((question) => question.id === questionId);
  const { data, error, retry } = useApi(available ? `/student/questions/${encodeURIComponent(questionId)}` : null);
  if (!available) return <div className="empty-card"><BookOpen size={26} aria-hidden="true" /><h1>Soal ini belum bisa dibuka</h1><Link className="button primary" to="/belajar">Kembali ke peta</Link></div>;
  if (!data) return <Status error={error} retry={retry}>Sedang menyiapkan kartu cerita…</Status>;
  return <Challenge key={questionId} question={data} level={level} onProgress={onProgress} />;
}
