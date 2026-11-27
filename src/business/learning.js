import { randomUUID } from 'node:crypto';
import { levels } from './content.js';
import { diagnose } from './diagnosis.js';
import { HttpError } from './auth.js';

export function summarizeProgress(questions, completions) {
  const earned = new Map(completions.map(({ questionId, stars }) => [questionId, stars]));
  let unlocked = true;
  const summaries = levels.map((level) => {
    const items = questions.filter((question) => question.level === level.id);
    const completed = items.filter((question) => earned.has(question.id)).length;
    const summary = {
      ...level,
      total: items.length,
      completed,
      stars: items.reduce((stars, question) => stars + (earned.get(question.id) ?? 0), 0),
      locked: !unlocked,
      questions: items.map(({ id, title }) => ({ id, title, completed: earned.has(id) })),
    };
    unlocked = unlocked && completed === items.length;
    return summary;
  });
  return {
    levels: summaries,
    completed: summaries.reduce((total, level) => total + level.completed, 0),
    total: questions.length,
    stars: completions.reduce((total, completion) => total + completion.stars, 0),
  };
}

async function getAvailableQuestion(repository, studentId, questionId) {
  const [questions, completions] = await Promise.all([repository.questions(), repository.completions(studentId)]);
  const question = questions.find(({ id }) => id === questionId);
  if (!question) throw new HttpError(404, 'Tantangan ini sudah tidak tersedia.');
  const progress = summarizeProgress(questions, completions);
  const level = progress.levels.find(({ id }) => id === question.level);
  if (level.locked) throw new HttpError(403, 'Selesaikan level sebelumnya untuk membuka tantangan ini.');
  return { question, level, progress };
}

export function createLearning(repository, now) {
  return {
    async progress(studentId) {
      const [questions, completions] = await Promise.all([repository.questions(), repository.completions(studentId)]);
      return summarizeProgress(questions, completions);
    },
    async question(studentId, questionId) {
      const { question, level } = await getAvailableQuestion(repository, studentId, questionId);
      const index = level.questions.findIndex(({ id }) => id === questionId);
      const { id, title, storyType, expression, instructions } = question;
      return {
        id, title, storyType, expression, instructions,
        level: level.id,
        position: index + 1,
        total: level.total,
        completed: level.questions[index].completed,
        cards: question.cards.map(({ id: cardId, text }) => ({ id: cardId, text })),
      };
    },
    async attempt(studentId, questionId, cardIds) {
      if (!Array.isArray(cardIds) || cardIds.length !== 3 || new Set(cardIds).size !== 3
        || cardIds.some((id) => typeof id !== 'string' || !id.length || id.length > 80)) {
        throw new HttpError(400, 'Pilih tepat tiga kartu kalimat yang berbeda.');
      }
      return repository.transaction(async (transaction) => {
        await transaction.lock(`kelasku:student:${studentId}`);
        await transaction.lock(`kelasku:question:${questionId}`);
        const { question, level, progress } = await getAvailableQuestion(transaction, studentId, questionId);
        if (cardIds.some((id) => !question.cards.some((card) => card.id === id))) {
          throw new HttpError(400, 'Ada kartu yang sudah tidak tersedia. Muat ulang soal dan coba lagi.');
        }
        const diagnosis = diagnose(question, cardIds);
        const completedBefore = level.questions.find(({ id }) => id === questionId).completed;
        const createdAt = now().toISOString();
        let stars = 0;
        if (diagnosis.correct && !completedBefore) {
          const previousAttempts = await transaction.questionAttemptCount(studentId, questionId);
          stars = Math.max(1, 3 - previousAttempts);
          await transaction.addCompletion(studentId, questionId, stars, createdAt);
        }
        await transaction.addAttempt({
          id: randomUUID(), studentId, question, cardIds,
          correct: diagnosis.correct, constraints: diagnosis.constraints, createdAt,
        });
        return { ...diagnosis, stars, totalStars: progress.stars + stars, completed: completedBefore || diagnosis.correct };
      });
    },
    async leaderboard(className) {
      const [students, completions, questions] = await Promise.all([repository.students(className), repository.completions(), repository.questions()]);
      const activeQuestions = new Set(questions.map(({ id }) => id));
      const byStudent = new Map(students.map(({ id, name, avatar, className }) => [id, { id, name, className, avatar, stars: 0, completed: 0 }]));
      for (const completion of completions) {
        const entry = byStudent.get(completion.studentId);
        if (!entry) continue;
        entry.stars += completion.stars;
        if (activeQuestions.has(completion.questionId)) entry.completed += 1;
      }
      const entries = [...byStudent.values()].sort((first, second) => second.stars - first.stars
        || second.completed - first.completed || first.name.localeCompare(second.name, 'id') || first.id.localeCompare(second.id));
      return { entries: entries.map((entry, index) => ({ ...entry, rank: index + 1 })) };
    },
  };
}
