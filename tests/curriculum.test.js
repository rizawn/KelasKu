import assert from 'node:assert/strict'
import test from 'node:test'
import { levels, seedQuestions } from '../src/business/content.js'
import { diagnose, normalizeQuestion, storyTypes } from '../src/business/diagnosis.js'

const complete = { C1: true, C2: true, C3: true, C4: true, C5: true }

test('the three levels each contain ten ordered challenges and all four story types', () => {
  assert.deepEqual(levels.map(({ id }) => id), [1, 2, 3])
  assert.equal(new Set(seedQuestions.map(({ id }) => id)).size, 30)
  for (const level of levels) {
    const questions = seedQuestions.filter(({ level: id }) => id === level.id)
    assert.deepEqual(questions.map(({ position }) => position), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    assert.deepEqual(new Set(questions.map(({ storyType }) => storyType)), new Set(storyTypes))
    for (const question of questions) {
      assert.ok(question.cards.length >= 6)
      assert.equal(question.expression.includes('?'), level.id === 2)
      assert.deepEqual(normalizeQuestion(question), question)
    }
  }
})

test('selected challenges let students build valid stories with different card choices', () => {
  const withAlternatives = seedQuestions.filter((question) => question.cards.length === 7)
  assert.deepEqual(withAlternatives.map(({ id }) => id), ['l2-05', 'l3-09'])
  for (const question of withAlternatives) {
    const choices = new Set(question.answers.map((answer) => [...answer].sort().join()))
    assert.equal(choices.size, 2)
    assert.equal(question.answers.length, 4)
  }
})

test('every card permutation is assessed and all authored answers are accepted', () => {
  for (const question of seedQuestions) {
    const ids = question.cards.map(({ id }) => id)
    for (const first of ids) {
      for (const second of ids.filter((id) => id !== first)) {
        for (const last of ids.filter((id) => id !== first && id !== second)) {
          const attempt = [first, second, last]
          const judged = diagnose(question, attempt)
          const approved = question.answers.some((answer) => answer.join() === attempt.join())
          assert.equal(judged.correct, approved, `${question.id}, ${attempt.join('/')}`)
          if (approved) {
            assert.deepEqual(judged.constraints, complete)
            assert.deepEqual(judged.incorrectSlots, [])
            assert.equal(judged.explanation, question.explanation)
          } else {
            assert.ok(Object.values(judged.constraints).includes(false))
            assert.ok(judged.incorrectSlots.length > 0 && judged.incorrectSlots.every((index) => index >= 0 && index <= 2))
            assert.ok(judged.hint)
            assert.equal(judged.explanation, '')
          }
        }
      }
    }
  }
})

test('diagnosis distinguishes the object, calculation, sentence structure, numbers, and story type', () => {
  const [combination, increase] = seedQuestions
  const [first, second, relation] = combination.answers[0]
  const [beginning, after, change] = increase.answers[0]
  const concept = combination.cards.find((card) => card.id === first).concept
  const differentObject = combination.cards.find((card) => card.concept !== concept).id
  const wrongRelation = combination.cards.find((card) => card.kind === 'relative' && card.id !== relation).id
  const wrongNumber = combination.cards.find((card) => card.kind === 'independent' && card.concept === concept
    && card.id !== first && card.id !== second).id

  assert.deepEqual(diagnose(combination, [differentObject, second, relation]).constraints, { ...complete, C4: false })
  assert.deepEqual(diagnose(increase, [after, beginning, change]).constraints, { ...complete, C1: false })
  assert.deepEqual(diagnose(combination, [relation, first, second]).constraints, { ...complete, C5: false })
  assert.deepEqual(diagnose(combination, [wrongNumber, second, relation]).constraints, { ...complete, C1: false, C3: false })
  const wrongType = diagnose(combination, [first, second, wrongRelation])
  assert.deepEqual(wrongType.constraints, { ...complete, C1: false, C2: false })
  assert.match(wrongType.hint, /kotak 3/)
})

test('reverse-thinking challenges require the correct unknown position and solution operation', () => {
  const levelTwo = seedQuestions.find(({ id }) => id === 'l2-03')
  const levelThree = seedQuestions.find(({ id }) => id === 'l3-03')
  assert.equal(diagnose(levelTwo, levelTwo.answers[0]).correct, true)
  assert.equal(diagnose(levelThree, levelThree.answers[0]).correct, true)
  assert.throws(() => normalizeQuestion({ ...levelTwo, expression: '16 − ? = 27' }), /bentuk soal/)
  assert.throws(() => normalizeQuestion({ ...levelThree, expression: '76 − 49' }), /bentuk soal/)
})

test('invalid compositions and inconsistent teacher data are rejected', () => {
  const [question] = seedQuestions
  const [first, second, relation] = question.answers[0]
  assert.throws(() => diagnose(question, [first, first, relation]), /tiga kartu yang berbeda/)
  assert.throws(() => diagnose(question, [first, second, 'missing']), /dari soal ini/)
  assert.throws(() => normalizeQuestion({ ...question, answers: [[first, relation, second]] }), /dua informasi jumlah/)
  assert.throws(() => normalizeQuestion({ ...question, answers: [[first, second, 'missing']] }), /tidak tersedia/)
  assert.throws(() => normalizeQuestion({ ...question, expression: '18 * 7' }), /penjumlahan atau pengurangan/)
})
