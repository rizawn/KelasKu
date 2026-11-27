export const storyTypes = ['Penggabungan', 'Perubahan Bertambah', 'Perubahan Berkurang', 'Perbandingan']

const storyOperator = {
  Penggabungan: '+',
  'Perubahan Bertambah': '+',
  'Perubahan Berkurang': '-',
  Perbandingan: '-',
}

const storyHints = {
  Penggabungan: 'Cari kalimat yang membahas jumlah dari dua kelompok.',
  'Perubahan Bertambah': 'Cari kalimat yang menceritakan sesuatu bertambah.',
  'Perubahan Berkurang': 'Cari kalimat yang menceritakan sesuatu berkurang.',
  Perbandingan: 'Cari kalimat yang membandingkan dua jumlah.',
}

function formulaOf(expression, level) {
  const compact = expression.replace(/[−–]/g, '-').replace(/\s/g, '')
  const pattern = level === 2
    ? /^(\?|\d{1,5})([+-])(\?|\d{1,5})=(\d{1,5})$/
    : /^(\d{1,5})([+-])(\d{1,5})(?:=(\?))?$/
  const match = pattern.exec(compact)
  if (!match) return null

  const [, first, operator, second, result = '?'] = match
  const values = [first, second, result].map((value) => value === '?' ? null : Number(value))
  if (values.filter((value) => value === null).length !== 1) return null
  return { values, operator }
}

function storyFormula(first, second, relative) {
  const change = relative.storyType === 'Perubahan Bertambah' || relative.storyType === 'Perubahan Berkurang'
  return change
    ? [first.number, relative.number, second.number]
    : [first.number, second.number, relative.number]
}

function calculationFor(values, operator) {
  const [a, b, result] = values
  if (result === null) return { values: [a, b, null], operator }
  if (a === null && operator === '-') return { values: [result, b, null], operator: '+' }
  if (a === null) return { values: [result, b, null], operator: '-' }
  if (operator === '-') return { values: [a, result, null], operator: '-' }
  return { values: [result, a, null], operator: '-' }
}

function sameValues(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

function matchesCalculation(formula, level, first, second, relative) {
  if (!formula || !first || !second || !relative) return false

  const values = storyFormula(first, second, relative)
  if (values.filter((value) => value === null).length !== 1) return false

  const isReverse = values[2] !== null
  if (isReverse !== (level !== 1)) return false

  const operation = relative.operator
  const calculation = calculationFor(values, operation)
  const [a, b] = calculation.values
  if (calculation.operator === '-' && a < b) return false
  if (level === 2) return operation === formula.operator && sameValues(values, formula.values)
  if (calculation.operator !== formula.operator) return false
  return sameValues(calculation.values, formula.values)
    || (level === 3 && calculation.operator === '+' && sameValues([b, a, null], formula.values))
}

function numberKey(values) {
  return values.map((value) => value === null ? '?' : String(value)).sort().join(',')
}

function measure(question, cards, formula) {
  const independent = cards.filter((card) => card.kind === 'independent')
  const relations = cards.filter((card) => card.kind === 'relative')
  const [first, second] = independent
  const relative = relations.length === 1 ? relations[0] : null
  const swapCompatible = relative?.storyType === 'Penggabungan' || relative?.storyType === 'Perbandingan'

  return {
    C1: matchesCalculation(formula, question.level, first, second, relative)
      || (swapCompatible && matchesCalculation(formula, question.level, second, first, relative)),
    C2: relative?.storyType === question.storyType,
    C3: Boolean(formula && numberKey(cards.map((card) => card.number)) === numberKey(formula.values)),
    C4: Boolean(relative && cards.every((card) => card.concept === relative.concept)),
    C5: cards.length === 3 && new Set(cards.map((card) => card.id)).size === 3
      && cards[0].kind === 'independent' && cards[1].kind === 'independent' && cards[2].kind === 'relative',
  }
}

function fail(message) {
  throw new Error(message)
}

function requiredText(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    fail(`${label} harus diisi, maksimal ${max} karakter.`)
  }
  return value.trim()
}

function identifier(value, label) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,96}$/.test(value)) {
    fail(`${label} hanya boleh berisi huruf, angka, garis bawah, atau tanda hubung.`)
  }
  return value
}

function choice(value, options, label) {
  if (!options.includes(value)) fail(`${label} tidak dikenali.`)
  return value
}

function normalizeCard(input, index) {
  if (!input || typeof input !== 'object') fail(`Kartu ${index + 1} tidak valid.`)
  const prefix = `Kartu ${index + 1}`
  const kind = choice(input.kind, ['independent', 'relative'], `${prefix}: jenis kalimat`)
  const number = input.number ?? null
  if (number !== null && (!Number.isInteger(number) || number < 0 || number > 99999)) {
    fail(`${prefix}: bilangan harus berupa bilangan bulat dari 0 sampai 99.999.`)
  }
  const storyType = kind === 'relative' ? choice(input.storyType, storyTypes, `${prefix}: jenis cerita`) : null
  const operator = kind === 'relative' ? choice(input.operator, ['+', '-'], `${prefix}: operasi cerita`) : null
  if (operator && operator !== storyOperator[storyType]) {
    fail(`${prefix}: operasi cerita untuk ${storyType} harus ${storyOperator[storyType]}.`)
  }
  return {
    id: identifier(input.id, `${prefix}: ID`),
    text: requiredText(input.text, 300, `${prefix}: teks`),
    kind,
    number,
    concept: requiredText(input.concept, 80, `${prefix}: konsep objek`).toLocaleLowerCase('id-ID'),
    storyType,
    operator,
  }
}

export function normalizeQuestion(input) {
  if (!input || typeof input !== 'object') fail('Isi soal tidak valid.')
  const level = choice(input.level, [1, 2, 3], 'Level')
  const expression = requiredText(input.expression, 60, 'Rumus')
  const formula = formulaOf(expression, level)
  if (!formula) {
    fail(level === 2 ? 'Gunakan rumus cerita dengan bilangan yang dicari, misalnya 12 + ? = 21.'
      : 'Gunakan operasi penjumlahan atau pengurangan, misalnya 21 − 12.')
  }
  if (!Array.isArray(input.cards) || input.cards.length < 3 || input.cards.length > 16) {
    fail('Soal harus memiliki 3 sampai 16 kartu kalimat.')
  }
  if (!Array.isArray(input.answers) || input.answers.length < 1 || input.answers.length > 32) {
    fail('Tentukan 1 sampai 32 susunan jawaban yang benar.')
  }
  const cards = input.cards.map(normalizeCard)
  const cardById = new Map(cards.map((card) => [card.id, card]))
  if (cardById.size !== cards.length) fail('Setiap kartu harus memiliki ID yang berbeda.')

  const question = {
    level,
    title: requiredText(input.title, 90, 'Judul soal'),
    storyType: choice(input.storyType, storyTypes, 'Jenis cerita'),
    expression,
    instructions: requiredText(input.instructions, 350, 'Instruksi soal'),
    explanation: requiredText(input.explanation, 500, 'Penjelasan jawaban'),
    cards,
  }
  if (input.id !== undefined) question.id = identifier(input.id, 'ID soal')
  if (input.position !== undefined) {
    if (!Number.isInteger(input.position) || input.position < 1) fail('Posisi soal harus dimulai dari 1.')
    question.position = input.position
  }

  const signatures = new Set()
  question.answers = input.answers.map((answer, index) => {
    const label = `Jawaban ${index + 1}`
    if (!Array.isArray(answer) || answer.length !== 3 || new Set(answer).size !== 3) {
      fail(`${label} harus berisi tiga kartu berbeda.`)
    }
    if (answer.some((id) => !cardById.has(id))) fail(`${label} memakai kartu yang tidak tersedia.`)
    const signature = answer.join(',')
    if (signatures.has(signature)) fail(`${label} sudah dicantumkan sebelumnya.`)
    signatures.add(signature)

    const constraints = measure(question, answer.map((id) => cardById.get(id)), formula)
    if (!constraints.C5) fail(`${label} harus berisi dua informasi jumlah lalu satu kalimat hubungan.`)
    if (!constraints.C2) fail(`${label} harus mengikuti jenis cerita soal.`)
    if (!constraints.C4) fail(`${label} harus memakai kartu dari satu konteks objek.`)
    if (!constraints.C3) fail(`${label} harus memakai dua bilangan dari rumus dan satu jumlah yang ditanyakan.`)
    if (!constraints.C1) fail(`${label} tidak sesuai dengan rumus atau bentuk soal untuk level ini.`)
    return [...answer]
  })

  return question
}

export function diagnose(question, cardIds) {
  const cardById = new Map(question.cards.map((card) => [card.id, card]))
  if (!Array.isArray(cardIds) || cardIds.length !== 3 || new Set(cardIds).size !== 3
    || cardIds.some((id) => !cardById.has(id))) {
    fail('Pilih tiga kartu yang berbeda dari soal ini.')
  }
  const cards = cardIds.map((id) => cardById.get(id))
  const formula = formulaOf(question.expression, question.level)
  const constraints = measure(question, cards, formula)
  const approved = question.answers.some((answer) => sameValues(answer, cardIds))
  const correct = approved && Object.values(constraints).every(Boolean)
  if (correct) {
    return { correct, constraints, hint: '', incorrectSlots: [], explanation: question.explanation }
  }

  const misplacedKind = [0, 1, 2].find((index) => cards[index].kind !== (index === 2 ? 'relative' : 'independent'))
  if (!approved && Object.values(constraints).every(Boolean)) {
    const rightCards = question.answers.some((answer) => answer.every((id) => cardIds.includes(id)))
    constraints[rightCards ? 'C5' : 'C4'] = false
  }

  const mismatches = question.answers.map((answer) => [0, 1, 2].filter((index) => answer[index] !== cardIds[index]))
  const incorrectSlots = mismatches.reduce((fewest, indices) => indices.length < fewest.length ? indices : fewest)
  const box = `kotak ${incorrectSlots[0] + 1}`
  let hint = `Coba baca lagi ${box}. Apakah posisi bilangannya sudah sesuai dengan rumus?`
  if (!constraints.C5) {
    hint = misplacedKind === undefined
      ? 'Coba tukar urutan dua kartu informasi jumlah agar ceritanya lebih masuk akal.'
      : `Coba mulai dari kotak ${misplacedKind + 1}. Letakkan dua informasi jumlah sebelum kalimat hubungan.`
  } else if (!constraints.C2) {
    hint = `Coba lihat kotak 3. ${storyHints[question.storyType]}`
  } else if (!constraints.C4) {
    hint = `Coba lihat ${box}. Pilih kalimat yang bisa menjadi satu cerita dengan kartu lainnya.`
  } else if (!constraints.C3) {
    const numberSlot = incorrectSlots.find((index) => !formula.values.includes(cards[index].number))
    hint = `Coba periksa bilangan di kotak ${(numberSlot ?? incorrectSlots[0]) + 1}. Cocokkan dengan tantangannya.`
  }

  return { correct, constraints, hint, incorrectSlots, explanation: '' }
}
