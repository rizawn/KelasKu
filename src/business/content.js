import { normalizeQuestion } from './diagnosis.js'

export const levels = [
  { id: 1, title: 'Penjelajah Cerita', description: 'Temukan dua jumlah dan susun cerita hitung pertamamu.' },
  { id: 2, title: 'Detektif Angka', description: 'Ikuti petunjuk rumus cerita untuk menemukan jumlah yang hilang.' },
  { id: 3, title: 'Master Logika', description: 'Mulai dari cara menghitung, lalu bangun cerita yang cocok.' },
]

const combine = 'Penggabungan'
const increase = 'Perubahan Bertambah'
const decrease = 'Perubahan Berkurang'
const compare = 'Perbandingan'

const specifications = [
  [
    ['Robot di Pameran', combine, '18 + 7', [18, 7, null], 'robot', [
      'Kelas 4A memamerkan {q} robot.', 'Kelas 4B memamerkan {q} robot.', 'Berapa jumlah robot yang dipamerkan kedua kelas?',
    ]],
    ['Bibit Kebun Sekolah', increase, '24 + 13', [24, null, 13], 'bibit tomat', [
      'Awalnya ada {q} bibit tomat di kebun sekolah.', 'Berapa bibit tomat yang sekarang ada di kebun itu?', 'Penjaga kebun menambahkan {q} bibit tomat.',
    ]],
    ['Koleksi Stiker Bintang', compare, '35 − 22', [35, 22, null], 'stiker bintang', [
      'Rani punya {q} stiker bintang.', 'Farel punya {q} stiker bintang.', 'Berapa selisih jumlah stiker bintang Rani dan Farel?',
    ]],
    ['Roti Pudapan', decrease, '42 − 16', [42, null, 16], 'roti', [
      'Kantin menyiapkan {q} roti.', 'Berapa roti yang tersisa di kantin?', 'Saat istirahat, siswa membeli {q} roti dari kantin.',
    ]],
    ['Bendera Lomba', combine, '27 + 36', [27, 36, null], 'bendera', [
      'Ada {q} bendera merah di lapangan.', 'Ada {q} bendera putih di lapangan.', 'Berapa jumlah bendera merah dan putih di lapangan?',
    ]],
    ['Teman Perpustakaan', increase, '58 + 17', [58, null, 17], 'buku cerita', [
      'Semula rak pojok baca berisi {q} buku cerita.', 'Berapa buku cerita yang sekarang ada di rak?', 'Bu Rika menambahkan {q} buku cerita ke rak itu.',
    ]],
    ['Layang-layang Kertas', decrease, '81 − 29', [81, null, 29], 'layang-layang', [
      'Panitia festival punya {q} layang-layang.', 'Berapa layang-layang yang masih dipegang panitia?', 'Panitia membagikan {q} layang-layang kepada peserta.',
    ]],
    ['Panen Kebun Buah', compare, '76 − 49', [76, 49, null], 'jeruk', [
      'Bima memanen {q} jeruk di kebun.', 'Mila memanen {q} jeruk di kebun.', 'Berapa selisih jumlah jeruk yang dipanen Bima dan Mila?',
    ]],
    ['Tiket Pentas Seni', combine, '125 + 87', [125, 87, null], 'tiket', [
      'Loket depan menjual {q} tiket pentas seni.', 'Loket samping menjual {q} tiket pentas seni.', 'Berapa jumlah tiket pentas seni yang dijual kedua loket?',
    ]],
    ['Persediaan Kertas', decrease, '160 − 68', [160, null, 68], 'lembar kertas', [
      'Di ruang seni ada {q} lembar kertas.', 'Berapa lembar kertas yang masih tersedia di ruang seni?', 'Anak-anak memakai {q} lembar kertas untuk membuat kolase.',
    ]],
  ],
  [
    ['Spidol Warna di Kelas', combine, '12 + ? = 21', [12, null, 21], 'spidol', [
      'Ada {q} spidol biru di meja kelas.', 'Berapa spidol merah yang ada di meja itu?', 'Jumlah spidol biru dan merah di meja adalah {q}.',
    ]],
    ['Ikan di Kolam', increase, '28 + ? = 43', [28, 43, null], 'ikan nila', [
      'Mula-mula ada {q} ikan nila di kolam sekolah.', 'Sekarang ada {q} ikan nila di kolam itu.', 'Berapa ikan nila yang ditambahkan ke kolam?',
    ]],
    ['Bola di Gudang', decrease, '? − 16 = 27', [null, 27, 16], 'bola', [
      'Berapa bola yang semula ada di gudang olahraga?', 'Sekarang tersisa {q} bola di gudang itu.', 'Pak Doni membawa {q} bola dari gudang ke lapangan.',
    ]],
    ['Kelereng di Teras', compare, '57 − ? = 19', [57, null, 19], 'kelereng', [
      'Arga memiliki {q} kelereng.', 'Berapa kelereng yang dimiliki Bayu?', 'Arga memiliki {q} kelereng lebih banyak daripada Bayu.',
    ]],
    ['Bunga untuk Pentas', combine, '? + 38 = 72', [null, 38, 72], 'bunga kertas', [
      'Berapa bunga kertas yang dibuat kelas 4A?', 'Kelas 4B membuat {q} bunga kertas.', 'Kedua kelas membuat {q} bunga kertas untuk hiasan pentas.',
    ], 'Anak-anak kelas 4B menyelesaikan {q} bunga kertas.'],
    ['Kartu Ucapan', increase, '? + 37 = 102', [null, 102, 37], 'kartu ucapan', [
      'Berapa kartu ucapan yang awalnya ada di kotak kelas?', 'Sekarang ada {q} kartu ucapan di kotak kelas.', 'Bu Sari memasukkan {q} kartu ucapan tambahan ke kotak.',
    ]],
    ['Kue di Bazar', decrease, '95 − ? = 58', [95, 58, null], 'kue lapis', [
      'Stan bazar menyiapkan {q} kue lapis.', 'Setelah istirahat, tersisa {q} kue lapis di stan itu.', 'Berapa kue lapis yang sudah dibeli pengunjung?',
    ]],
    ['Manik-manik Gelang', compare, '? − 48 = 26', [null, 48, 26], 'manik-manik', [
      'Berapa manik-manik yang dimiliki Tia?', 'Dewi memiliki {q} manik-manik.', 'Tia memiliki {q} manik-manik lebih banyak daripada Dewi.',
    ]],
    ['Pohon di Kebun Kota', combine, '86 + ? = 151', [86, null, 151], 'pohon', [
      'Ada {q} pohon mangga di kebun kota.', 'Berapa pohon rambutan yang ada di kebun kota?', 'Jumlah pohon mangga dan rambutan di kebun kota adalah {q}.',
    ]],
    ['Paket Sumbangan', decrease, '? − 49 = 117', [null, 117, 49], 'paket makanan', [
      'Berapa paket makanan yang awalnya ada di aula?', 'Sekarang tersisa {q} paket makanan di aula.', 'Relawan sudah menyalurkan {q} paket makanan dari aula.',
    ]],
  ],
  [
    ['Buku di Dua Rak', combine, '81 − 34', [34, null, 81], 'buku', [
      'Rak biru berisi {q} buku.', 'Berapa buku yang ada di rak hijau?', 'Rak biru dan rak hijau berisi {q} buku jika dihitung bersama.',
    ]],
    ['Peserta Jelajah Alam', increase, '114 − 67', [67, 114, null], 'peserta', [
      'Pada pagi hari, ada {q} peserta yang terdaftar.', 'Pada siang hari, ada {q} peserta yang terdaftar.', 'Berapa peserta yang baru mendaftar setelah pagi?',
    ]],
    ['Pensil untuk Teman', decrease, '76 + 49', [null, 76, 49], 'pensil', [
      'Berapa pensil yang semula dikumpulkan panitia?', 'Sekarang panitia masih memiliki {q} pensil.', 'Panitia sudah membagikan {q} pensil kepada siswa baru.',
    ]],
    ['Kartu dari Pos Jelajah', compare, '186 − 69', [186, null, 69], 'kartu', [
      'Regu Merah mengumpulkan {q} kartu dari pos jelajah.', 'Berapa kartu yang dikumpulkan Regu Biru?', 'Regu Merah mengumpulkan {q} kartu lebih banyak daripada Regu Biru.',
    ]],
    ['Topi di Koperasi', combine, '207 − 88', [null, 88, 207], 'topi', [
      'Berapa topi merah yang tersedia di koperasi?', 'Ada {q} topi biru di koperasi.', 'Jumlah topi merah dan biru di koperasi adalah {q}.',
    ]],
    ['Burung di Pohon', increase, '153 − 56', [null, 153, 56], 'burung pipit', [
      'Berapa burung pipit yang semula bertengger di pohon?', 'Sekarang ada {q} burung pipit di pohon itu.', 'Sebanyak {q} burung pipit datang dan ikut bertengger.',
    ]],
    ['Botol untuk Daur Ulang', decrease, '235 − 147', [235, 147, null], 'botol plastik', [
      'Awalnya pos daur ulang menyimpan {q} botol plastik.', 'Sekarang ada {q} botol plastik di pos itu.', 'Berapa botol plastik yang sudah diambil petugas daur ulang?',
    ]],
    ['Buku Catatan Koperasi', compare, '138 + 54', [null, 138, 54], 'buku catatan', [
      'Berapa buku catatan yang terjual hari Selasa?', 'Hari Senin koperasi menjual {q} buku catatan.', 'Hari Selasa, koperasi menjual {q} buku catatan lebih banyak daripada hari Senin.',
    ]],
    ['Lampion Festival Kampung', combine, '305 − 126', [126, null, 305], 'lampion', [
      'Warga memasang {q} lampion merah di jalan.', 'Berapa lampion kuning yang dipasang di jalan itu?', 'Jumlah lampion merah dan kuning di jalan adalah {q}.',
    ], 'Ada {q} lampion merah yang dipasang warga di sepanjang jalan.'],
    ['Perpustakaan Keliling', decrease, '214 + 96', [null, 214, 96], 'buku bacaan', [
      'Berapa buku bacaan yang mula-mula dibawa mobil perpustakaan?', 'Sekarang masih ada {q} buku bacaan di mobil itu.', 'Pada pemberhentian pertama, pengunjung meminjam {q} buku bacaan.',
    ]],
  ],
]

const operators = { [combine]: '+', [increase]: '+', [decrease]: '-', [compare]: '-' }

const directions = [
  'Susun dua kartu informasi dan satu kartu hubungan menjadi soal cerita yang cocok dengan operasi ini.',
  'Perhatikan posisi tanda tanya. Susun cerita yang cocok dengan rumus dan jumlah yang ditanyakan.',
  'Gunakan operasi ini untuk menghitung jumlah yang ditanyakan dalam ceritamu. Petunjuknya ada pada jenis cerita.',
]

const otherObjects = [
  ['kancing', 'Di ruang jahit ada {q} kancing.'],
  ['kuas', 'Di lemari kelas seni ada {q} kuas.'],
  ['batu kecil', 'Di dekat pagar ada {q} batu kecil.'],
  ['pot semai', 'Di teras rumah ada {q} pot semai.'],
  ['kartu pos', 'Di ruang tamu ada {q} kartu pos.'],
]

function alternateRelation(type, concept, number) {
  if (type === combine) {
    return number === null
      ? `Berapa jumlah ${concept} dari kedua kelompok?`
      : `Jumlah ${concept} dari kedua kelompok adalah ${number}.`
  }
  return number === null
    ? `Berapa selisih jumlah ${concept} dari kedua kelompok?`
    : `Selisih jumlah ${concept} dari kedua kelompok adalah ${number}.`
}

function explain(level, storyType, expression, quantities) {
  const [first, second, relative] = quantities
  const change = storyType === increase || storyType === decrease
  const terms = change ? [first, relative, second] : [first, second, relative]
  const [left, right, result] = terms.map((term) => term === null ? '?' : term)
  const operator = operators[storyType] === '+' ? '+' : '−'
  const relation = `${left} ${operator} ${right} = ${result}`
  if (level === 1) {
    const total = operators[storyType] === '+' ? terms[0] + terms[1] : terms[0] - terms[1]
    return `Ceritamu mengikuti operasi ${expression}. Jumlah yang ditanyakan adalah ${total}.`
  }
  if (level === 2) return `Ceritamu cocok dengan ${relation}. Tanda tanya berada pada jumlah yang ditanyakan.`
  return `Ceritamu mengikuti hubungan ${relation}. Jumlah yang ditanyakan bisa ditemukan dengan ${expression}.`
}

function shuffle(cards, seed) {
  const mixed = [...cards]
  for (let index = mixed.length - 1; index > 0; index -= 1) {
    seed = (seed * 16807) % 2147483647
    const swapWith = seed % (index + 1)
    const card = mixed[index]
    mixed[index] = mixed[swapWith]
    mixed[swapWith] = card
  }
  return mixed
}

function makeQuestion(level, position, specification) {
  const [title, storyType, expression, quantities, concept, sentences, alternate] = specification
  const buildCard = (key, template, number, cardConcept, type = null) => ({
    key,
    text: template.replaceAll('{q}', String(number ?? '…')),
    number,
    concept: cardConcept,
    kind: type ? 'relative' : 'independent',
    storyType: type,
    operator: type ? operators[type] : null,
  })

  const necessary = sentences.map((template, index) =>
    buildCard(index, template, quantities[index], concept, index === 2 ? storyType : null))
  const knownIndex = quantities[0] === null ? 1 : 0
  const knownNumber = quantities[knownIndex]
  const [otherConcept, otherSentence] = otherObjects[(level + position) % otherObjects.length]
  const competingType = storyType === combine || storyType === increase ? compare : combine
  const extra = [
    buildCard(3, sentences[knownIndex], knownNumber + 2 + position % 6, concept),
    buildCard(4, otherSentence, knownNumber, otherConcept),
    buildCard(5, alternateRelation(competingType, concept, quantities[2]), quantities[2], concept, competingType),
  ]
  if (alternate) extra.push(buildCard(6, alternate, knownNumber, concept))

  const shuffled = shuffle([...necessary, ...extra], level * 131 + position * 99)
  const ids = new Map(shuffled.map(({ key }, index) => [key, `k${index + 1}`]))
  const cards = shuffled.map(({ key, ...card }) => ({ ...card, id: ids.get(key) }))
  const answerKeys = [[0, 1, 2]]
  if (alternate) answerKeys.push(knownIndex === 0 ? [6, 1, 2] : [0, 6, 2])
  if (storyType === combine || storyType === compare) {
    answerKeys.push(...answerKeys.map(([first, second, relation]) => [second, first, relation]))
  }
  const answers = answerKeys.map((keys) => keys.map((key) => ids.get(key)))

  return normalizeQuestion({
    id: `l${level}-${String(position).padStart(2, '0')}`,
    level,
    position,
    title,
    storyType,
    expression,
    instructions: directions[level - 1],
    explanation: explain(level, storyType, expression, quantities),
    cards,
    answers,
  })
}

export const seedQuestions = specifications.flatMap((questions, index) =>
  questions.map((specification, position) => makeQuestion(index + 1, position + 1, specification)))
