import { randomBytes, randomUUID } from 'node:crypto';
import { hashPassword, makeAccount, validateAccount } from './auth.js';
import { seedQuestions } from './content.js';
import { diagnose } from './diagnosis.js';

const demoAccounts = [
  { id: 'demo-teacher', name: 'Bu Rani', username: 'guru', className: '4A', role: 'teacher', avatar: '📚' },
  { id: 'demo-student', name: 'Rafli', username: 'rafli', className: '4A', role: 'student', avatar: '🦊' },
  { id: 'demo-naya', name: 'Naya', username: 'naya', className: '4A', role: 'student', avatar: '🐰', completed: 16 },
  { id: 'demo-bima', name: 'Bima', username: 'bima', className: '4A', role: 'student', avatar: '🐯', completed: 11 },
  { id: 'demo-laras', name: 'Laras', username: 'laras', className: '4A', role: 'student', avatar: '🐼', completed: 6 },
  { id: 'demo-dimas', name: 'Dimas', username: 'dimas', className: '4B', role: 'student', avatar: '🐻', completed: 2 },
];

async function prepareDemoAccounts(password) {
  return Promise.all(demoAccounts.map(async (profile) => {
    const validated = validateAccount({ ...profile, password: password || randomBytes(24).toString('hex') });
    return { ...profile, passwordHash: await hashPassword(validated.password) };
  }));
}

async function seedDemoActivity(repository, account, questions, now) {
  if (!account.completed) return;
  const time = now().getTime();
  for (const [index, question] of questions.slice(0, account.completed).entries()) {
    const cardIds = question.answers[0];
    const { correct, constraints } = diagnose(question, cardIds);
    const createdAt = new Date(time - (account.completed - index) * 60 * 60 * 1000).toISOString();
    await repository.addAttempt({ id: randomUUID(), studentId: account.id, question, cardIds, correct, constraints, createdAt });
    await repository.addCompletion(account.id, question.id, 3, createdAt);
  }
  const impasse = account.id === 'demo-laras' && questions[account.completed];
  if (!impasse) return;
  const [first, second, third] = impasse.answers[0];
  const cardIds = [third, first, second];
  const { correct, constraints } = diagnose(impasse, cardIds);
  for (let index = 3; index > 0; index -= 1) {
    const createdAt = new Date(time - index * 15 * 60 * 1000).toISOString();
    await repository.addAttempt({ id: randomUUID(), studentId: account.id, question: impasse, cardIds, correct, constraints, createdAt });
  }
}

export async function initialize(repository, env, demoEnabled, now) {
  await repository.transaction(async (transaction) => {
    await transaction.lock('kelasku:initial-content');
    if (!await transaction.hasMarker('curriculum-v1')) {
      for (const question of seedQuestions) await transaction.addQuestion(question);
      await transaction.setMarker('curriculum-v1');
    }
    if (demoEnabled && !await transaction.hasMarker('demo-v1')) {
      await transaction.lock('kelasku:accounts');
      const questions = await transaction.questions();
      const accounts = await prepareDemoAccounts(env.KELASKU_DEMO_PASSWORD);
      for (const account of accounts) {
        if (await transaction.userByUsername(account.username)) continue;
        await transaction.addUser(makeAccount(account));
        await seedDemoActivity(transaction, account, questions, now);
      }
      await transaction.setMarker('demo-v1');
    }
    if (env.KELASKU_ADMIN_USERNAME || env.KELASKU_ADMIN_PASSWORD) {
      await transaction.lock('kelasku:accounts');
      const { password, ...profile } = validateAccount({
        username: env.KELASKU_ADMIN_USERNAME,
        password: env.KELASKU_ADMIN_PASSWORD,
        name: env.KELASKU_ADMIN_NAME || 'Guru KelasKu',
        className: env.KELASKU_ADMIN_CLASS || '4A',
      });
      const existing = await transaction.userByUsername(profile.username);
      if (!existing) {
        await transaction.addUser(makeAccount({ ...profile, role: 'teacher', avatar: '📚', passwordHash: await hashPassword(password) }));
      } else if (existing.role !== 'teacher' || existing.id === 'demo-teacher') {
        throw new Error('Gunakan nama pengguna lain untuk akun guru utama.');
      }
    }
  });
}
