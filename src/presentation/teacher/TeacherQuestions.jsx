import { ChevronRight, ClipboardList, Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { EmptyState, levelTitles, PageHeading, ResourceStatus, storyTypes, useTeacherData } from './teacherShared.jsx'

const returnToBank = { to: '/guru/soal', label: 'Bank soal' }
const operatorFor = (story) => story === 'Penggabungan' || story === 'Perubahan Bertambah' ? '+' : '-'

export function QuestionList() {
  const resource = useTeacherData('/teacher/questions')
  const [level, setLevel] = useState('')
  const [storyType, setStoryType] = useState('')
  const questions = resource.data?.questions || []
  const shown = questions.filter((question) => (!level || Number(level) === question.level) && (!storyType || storyType === question.storyType))

  return <>
    <PageHeading title="Bank soal" description="Kelola tantangan MONSAKUN, kartu kalimat, dan kombinasi jawaban." actions={<Link to="/guru/soal/baru" className="teacher-button teacher-primary"><Plus size={18} /> Tambah soal</Link>} />
    <section className="teacher-panel teacher-table-panel">
      <div className="teacher-filter-row">
        <label>Level<select value={level} onChange={(event) => setLevel(event.target.value)}><option value="">Semua level</option><LevelOptions /></select></label>
        <label>Jenis cerita<select value={storyType} onChange={(event) => setStoryType(event.target.value)}><option value="">Semua jenis cerita</option><StoryOptions /></select></label>
        {resource.data && <span>{shown.length} soal</span>}
      </div>
      <ResourceStatus resource={resource} message="Memuat soal…" />
      {resource.data && (shown.length ? <table className="teacher-table teacher-question-table">
        <thead><tr><th scope="col">Judul soal</th><th scope="col">Level</th><th scope="col">Jenis cerita</th><th scope="col">Jawaban sah</th><th scope="col">Aksi</th></tr></thead>
        <tbody>{shown.map((question) => <tr key={question.id}>
          <td data-label="Judul soal"><Link className="teacher-cell-title" to={`/guru/soal/${question.id}`}><ClipboardList size={18} />{question.title}</Link></td>
          <td data-label="Level"><span className="teacher-pill">Level {question.level}</span></td>
          <td data-label="Jenis cerita">{question.storyType}</td>
          <td data-label="Jawaban sah">{question.answers.length}</td>
          <td data-label="Aksi"><Link className="teacher-text-link" to={`/guru/soal/${question.id}`} aria-label={`Ubah ${question.title}`}>Ubah <ChevronRight size={16} /></Link></td>
        </tr>)}</tbody>
      </table> : <EmptyState title="Soal tidak ditemukan" description="Ubah filter atau tambahkan soal baru." />)}
    </section>
  </>
}

const blankCard = (id, kind = 'independent') => ({ id, text: '', kind, number: null, concept: '', storyType: kind === 'relative' ? storyTypes[0] : null, operator: kind === 'relative' ? '+' : null })
const initialQuestion = () => ({
  level: 1, title: '', storyType: storyTypes[0], expression: '', instructions: '', explanation: '',
  cards: [blankCard('kartu-1'), blankCard('kartu-2'), blankCard('kartu-3', 'relative')],
  answers: [['kartu-1', 'kartu-2', 'kartu-3']],
})

export function QuestionEditor() {
  const { id } = useParams()
  const resource = useTeacherData(id ? `/teacher/questions/${encodeURIComponent(id)}` : null)
  return <>
    <PageHeading title={id ? 'Ubah soal' : 'Tambah soal'} description="Susun petunjuk, kartu kalimat, dan urutan jawaban yang akan diperiksa di arena." back={returnToBank} />
    <ResourceStatus resource={resource} message="Memuat rincian soal…" />
    {(!id || resource.data) && <QuestionForm key={id || 'baru'} id={id} question={resource.data?.question} />}
  </>
}

function QuestionForm({ id, question }) {
  const [draft, setDraft] = useState(() => question || initialQuestion())
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const navigate = useNavigate()

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function updateCard(cardId, changes) {
    setDraft((current) => ({ ...current, cards: current.cards.map((card) => card.id === cardId ? { ...card, ...changes } : card) }))
  }

  function addCard() {
    let next = draft.cards.length + 1
    while (draft.cards.some((card) => card.id === `kartu-${next}`)) next += 1
    update('cards', [...draft.cards, blankCard(`kartu-${next}`)])
  }

  function removeCard(cardId) {
    setDraft((current) => ({ ...current, cards: current.cards.filter((card) => card.id !== cardId), answers: current.answers.map((answer) => answer.map((entry) => entry === cardId ? '' : entry)) }))
  }

  function updateAnswer(answerIndex, slot, cardId) {
    update('answers', draft.answers.map((answer, index) => index === answerIndex ? answer.map((entry, position) => position === slot ? cardId : entry) : answer))
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    if (draft.answers.some((answer) => answer.some((cardId) => !cardId) || new Set(answer).size !== 3)) {
      setError('Pilih tiga kartu yang berbeda untuk setiap kombinasi jawaban.')
      return
    }
    if (new Set(draft.answers.map((answer) => answer.join(','))).size !== draft.answers.length) {
      setError('Setiap kombinasi jawaban harus berbeda.')
      return
    }
    const { position, id: questionId, ...body } = draft
    setPending(true)
    try {
      await api(id ? `/teacher/questions/${encodeURIComponent(id)}` : '/teacher/questions', { method: id ? 'PUT' : 'POST', body })
      navigate('/guru/soal')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  async function deleteQuestion() {
    if (!window.confirm(`Hapus soal “${draft.title}”?`)) return
    setError('')
    setPending(true)
    try {
      await api(`/teacher/questions/${encodeURIComponent(id)}`, { method: 'DELETE' })
      navigate('/guru/soal')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  return <form className="teacher-form" onSubmit={save}>
      <section className="teacher-panel teacher-form-panel">
        <div className="teacher-panel-heading"><div><h2>Rincian tantangan</h2></div></div>
        <label>Judul soal<input autoComplete="off" maxLength={90} required value={draft.title} onChange={(event) => update('title', event.target.value)} /></label>
        <div className="teacher-form-grid">
          <label>Level<select value={draft.level} onChange={(event) => update('level', Number(event.target.value))}><LevelOptions /></select></label>
          <label>Jenis cerita<select value={draft.storyType} onChange={(event) => update('storyType', event.target.value)}><StoryOptions /></select></label>
          <label>Ekspresi matematika<input required maxLength={60} placeholder={draft.level === 2 ? '12 + ? = 21' : '12 + 9'} value={draft.expression} onChange={(event) => update('expression', event.target.value)} /></label>
        </div>
        <label>Instruksi siswa<textarea rows={2} required maxLength={350} value={draft.instructions} onChange={(event) => update('instructions', event.target.value)} /></label>
        <label>Penjelasan setelah jawaban benar<textarea rows={2} required maxLength={500} value={draft.explanation} onChange={(event) => update('explanation', event.target.value)} /></label>
      </section>
      <section className="teacher-panel teacher-form-panel">
        <div className="teacher-panel-heading"><div><h2>Kartu kalimat</h2><p>Kartu yang tidak muncul dalam kombinasi jawaban akan menjadi pengecoh.</p></div></div>
        {draft.cards.map((card, index) => <CardEditor key={card.id} card={card} index={index} update={(changes) => updateCard(card.id, changes)} remove={() => removeCard(card.id)} canRemove={draft.cards.length > 3} />)}
        <button type="button" className="teacher-button teacher-fit" disabled={draft.cards.length >= 16} onClick={addCard}><Plus size={18} /> Tambah kartu</button>
      </section>
      <section className="teacher-panel teacher-form-panel">
        <div className="teacher-panel-heading"><div><h2>Kombinasi jawaban sah</h2><p>Tentukan dua kartu jumlah dan satu kartu hubungan. Tambahkan satu kombinasi untuk setiap urutan sah.</p></div></div>
        {draft.answers.map((answer, index) => <fieldset className="teacher-editor-card" key={index}>
          <legend>Jawaban {index + 1}</legend>
          <div className="teacher-form-grid">
            {answer.map((cardId, slot) => <label key={slot}>{['Jumlah pertama', 'Jumlah kedua', 'Hubungan'][slot]}
              <select required value={cardId} onChange={(event) => updateAnswer(index, slot, event.target.value)}>
                <option value="">Pilih kartu</option>
                {draft.cards.map((card, cardIndex) => card.kind === (slot === 2 ? 'relative' : 'independent') && <option key={card.id} value={card.id}>Kartu {cardIndex + 1}{card.text && ` · ${card.text}`}</option>)}
              </select>
            </label>)}
          </div>
          {draft.answers.length > 1 && <button type="button" className="teacher-button teacher-button-danger teacher-fit" aria-label={`Hapus jawaban ${index + 1}`} onClick={() => update('answers', draft.answers.filter((_, answerIndex) => answerIndex !== index))}><Trash2 size={17} /> Hapus kombinasi</button>}
        </fieldset>)}
        <button type="button" className="teacher-button teacher-fit" disabled={draft.answers.length >= 32} onClick={() => update('answers', [...draft.answers, ['', '', '']])}><Plus size={18} /> Tambah kombinasi</button>
      </section>
      {error && <p className="teacher-status teacher-status-error" role="alert">{error}</p>}
      <div className="teacher-actions teacher-form-actions">
        <button className="teacher-button teacher-primary" disabled={pending} type="submit"><Save size={18} /> {pending ? 'Memproses…' : 'Simpan soal'}</button>
        <Link className="teacher-button" to="/guru/soal">Batal</Link>
        {id && <button className="teacher-button teacher-button-danger" type="button" disabled={pending} onClick={deleteQuestion}><Trash2 size={18} /> Hapus soal</button>}
      </div>
    </form>
}

function CardEditor({ card, index, update, remove, canRemove }) {
  function changeKind(kind) {
    const storyType = kind === 'relative' ? storyTypes[0] : null
    update({ kind, storyType, operator: storyType ? operatorFor(storyType) : null })
  }

  return <fieldset className="teacher-editor-card">
    <legend>Kartu {index + 1}</legend>
    <label>Kalimat<textarea rows={2} required maxLength={300} value={card.text} onChange={(event) => update({ text: event.target.value })} /></label>
    <div className="teacher-form-grid">
      <label>Peran kartu<select value={card.kind} onChange={(event) => changeKind(event.target.value)}><option value="independent">Kalimat jumlah</option><option value="relative">Kalimat hubungan</option></select></label>
      <label>Bilangan<input type="number" step="1" min="0" value={card.number ?? ''} onChange={(event) => update({ number: event.target.value === '' ? null : Number(event.target.value) })} /><small>Kosongkan jika jumlah ditanyakan.</small></label>
      <label>Objek atau konsep<input required maxLength={80} placeholder="Contoh apel" value={card.concept} onChange={(event) => update({ concept: event.target.value })} /></label>
      {card.kind === 'relative' && <label>Jenis hubungan<select value={card.storyType} onChange={(event) => update({ storyType: event.target.value, operator: operatorFor(event.target.value) })}><StoryOptions /></select></label>}
    </div>
    {canRemove && <button type="button" className="teacher-button teacher-button-danger teacher-fit" aria-label={`Hapus kartu ${index + 1}`} onClick={remove}><Trash2 size={17} /> Hapus kartu</button>}
  </fieldset>
}

function LevelOptions() {
  return levelTitles.map((title, index) => <option key={title} value={index + 1}>{index + 1} · {title}</option>)
}

function StoryOptions() {
  return storyTypes.map((type) => <option key={type} value={type}>{type}</option>)
}
