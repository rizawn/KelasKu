import { randomUUID } from 'node:crypto';
import { hashPassword, HttpError, makeAccount, publicUser, validateAccount } from './auth.js';
import { normalizeQuestion } from './diagnosis.js';
import { levels } from './content.js';

const constraintLabels = {
  C1: 'Perhitungan', C2: 'Jenis cerita', C3: 'Bilangan', C4: 'Objek / konsep', C5: 'Struktur kalimat',
};

const percent = (numerator, denominator) => denominator ? Math.round(100 * numerator / denominator) : 0;

function constraintStats(attempts) {
  return Object.entries(constraintLabels).map(([id, label]) => ({
    id, label, failed: attempts.filter((attempt) => attempt.constraints[id] === false).length, total: attempts.length,
  }));
}

function studentsWithStats(students, questions, completions, attempts) {
  const activeQuestions = new Set(questions.map(({ id }) => id));
  const profiles = new Map(students.map((student) => [student.id, {
    ...publicUser(student), total: questions.length, completed: 0, stars: 0, attempts: 0, lastActive: null,
  }]));
  for (const attempt of attempts) {
    const profile = profiles.get(attempt.studentId);
    if (!profile) continue;
    profile.attempts += 1;
    profile.lastActive ||= attempt.createdAt;
  }
  for (const completion of completions) {
    const profile = profiles.get(completion.studentId);
    if (!profile) continue;
    profile.stars += completion.stars;
    if (activeQuestions.has(completion.questionId)) profile.completed += 1;
  }
  return [...profiles.values()].map((profile) => ({ ...profile, progress: percent(profile.completed, profile.total) }));
}

function findImpasses(attempts, completions, questions) {
  const active = new Map(questions.map((question) => [question.id, question]));
  const keyFor = ({ studentId, questionId }) => `${studentId}:${questionId}`;
  const solved = new Set(completions.map(keyFor));
  const failures = new Map();
  for (const attempt of attempts) {
    const key = keyFor(attempt);
    if (attempt.correct || solved.has(key) || !active.has(attempt.questionId)) continue;
    const record = failures.get(key) ?? {
      studentId: attempt.studentId,
      questionId: attempt.questionId,
      questionTitle: active.get(attempt.questionId).title,
      failedCount: 0,
    };
    record.failedCount += 1;
    failures.set(key, record);
  }
  return [...failures.values()].filter(({ failedCount }) => failedCount >= 3).sort((a, b) => b.failedCount - a.failedCount);
}

function questionPayload(input) {
  try {
    const { id, position, ...fields } = input ?? {};
    return normalizeQuestion(fields);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
}

async function existingQuestion(repository, id) {
  const question = await repository.question(id);
  if (!question) throw new HttpError(404, 'Soal ini sudah tidak tersedia.');
  return question;
}

const nextPosition = (questions, level) => 1 + questions.reduce((position, question) => (
  question.level === level ? Math.max(position, question.position) : position
), 0);

export function createTeacherService(repository, now) {
  return {
    async dashboard() {
      const [students, questions, completions, attempts] = await Promise.all([
        repository.students(), repository.questions(), repository.completions(), repository.attempts(),
      ]);
      const profiles = studentsWithStats(students, questions, completions, attempts);
      const studentById = new Map(profiles.map((student) => [student.id, student]));
      const questionById = new Map(questions.map((question) => [question.id, question]));
      const recentCutoff = new Date(now().getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      return {
        totalStudents: profiles.length,
        activeStudents: profiles.filter(({ lastActive }) => lastActive && lastActive >= recentCutoff).length,
        completionRate: percent(profiles.filter(({ completed, total }) => total > 0 && completed === total).length, profiles.length),
        averageProgress: percent(profiles.reduce((sum, student) => sum + student.completed, 0), profiles.length * questions.length),
        levels: levels.map((level) => ({
          id: level.id, title: level.title,
          total: questions.filter((question) => question.level === level.id).length * profiles.length,
          completed: completions.filter((completion) => questionById.get(completion.questionId)?.level === level.id).length,
        })),
        constraints: constraintStats(attempts),
        impasses: findImpasses(attempts, completions, questions).filter(({ studentId }) => studentById.has(studentId)).slice(0, 8).map((record) => {
          const { id, name, className } = studentById.get(record.studentId);
          return { ...record, id, name, className };
        }),
        activity: attempts.slice(0, 8).map(({ id, studentId, questionTitle, correct, createdAt }) => ({
          id, studentId, studentName: studentById.get(studentId)?.name ?? 'Siswa', questionTitle, correct, createdAt,
        })),
      };
    },
    async questions() {
      return { questions: await repository.questions() };
    },
    async question(id) {
      return { question: await existingQuestion(repository, id) };
    },
    async saveQuestion(id, input) {
      const fields = questionPayload(input);
      return repository.transaction(async (transaction) => {
        await transaction.lock('kelasku:course-order');
        if (id) await transaction.lock(`kelasku:question:${id}`);
        const previous = id ? await existingQuestion(transaction, id) : null;
        const position = previous?.level === fields.level ? previous.position : nextPosition(await transaction.questions(), fields.level);
        const question = { ...fields, id: id ?? randomUUID(), position };
        if (previous) await transaction.updateQuestion(question);
        else await transaction.addQuestion(question);
        return { question };
      });
    },
    async deleteQuestion(id) {
      await repository.transaction(async (transaction) => {
        await transaction.lock('kelasku:course-order');
        await transaction.lock(`kelasku:question:${id}`);
        await existingQuestion(transaction, id);
        await transaction.archiveQuestion(id, now().toISOString());
      });
    },
    async students() {
      const [students, questions, completions, attempts] = await Promise.all([
        repository.students(), repository.questions(), repository.completions(), repository.attempts(),
      ]);
      return { students: studentsWithStats(students, questions, completions, attempts) };
    },
    async student(id) {
      const user = await repository.userById(id);
      if (!user || user.role !== 'student') throw new HttpError(404, 'Siswa ini tidak ditemukan.');
      const [questions, completions, attempts] = await Promise.all([
        repository.questions(), repository.completions(id), repository.attempts(id),
      ]);
      const [student] = studentsWithStats([user], questions, completions, attempts);
      return { student, attempts, constraints: constraintStats(attempts), impasses: findImpasses(attempts, completions, questions) };
    },
    async addStudents(input) {
      if (!Array.isArray(input) || input.length < 1 || input.length > 100) {
        throw new HttpError(400, 'Masukkan 1 sampai 100 akun siswa sekaligus.');
      }
      const accounts = input.map(validateAccount);
      if (new Set(accounts.map(({ username }) => username)).size !== accounts.length) {
        throw new HttpError(400, 'Setiap siswa harus memiliki nama pengguna yang berbeda.');
      }
      const students = await Promise.all(accounts.map(async ({ password, ...profile }) => makeAccount({
        ...profile, role: 'student', avatar: '🙂', passwordHash: await hashPassword(password),
      })));
      return repository.transaction(async (transaction) => {
        await transaction.lock('kelasku:accounts');
        for (const account of students) {
          if (await transaction.userByUsername(account.username)) throw new HttpError(409, `Nama pengguna “${account.username}” sudah dipakai.`);
          await transaction.addUser(account);
        }
        return { students: students.map(publicUser) };
      });
    },
  };
}
