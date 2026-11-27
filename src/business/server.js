import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import { openDatabase } from '../data/database.js';
import { createRepository } from '../data/repository.js';
import { createAuth, HttpError, publicUser } from './auth.js';
import { initialize } from './initialize.js';
import { createLearning } from './learning.js';
import { createTeacherService } from './teacher.js';

const defaultDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist');

function apiRoutes(repository, { demoEnabled, secureCookie, now }) {
  const router = express.Router();
  const auth = createAuth(repository, { demoEnabled, secureCookie, now });
  const learning = createLearning(repository, now);
  const teacher = createTeacherService(repository, now);

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const site = req.get('Sec-Fetch-Site');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && site && !['same-origin', 'none'].includes(site)) {
      throw new HttpError(403, 'Buka KelasKu untuk mengirim permintaan ini.');
    }
    next();
  });
  router.use(express.json({ limit: '64kb' }));
  router.get('/health', (_req, res) => res.json({ status: 'ok', storage: repository.kind }));
  router.post('/auth/login', auth.login);
  router.post('/auth/demo', auth.demo);
  router.post('/auth/logout', auth.logout);
  router.use(auth.read);
  router.get('/auth/me', (req, res) => res.json({ user: publicUser(req.user), demo: demoEnabled }));

  const studentRoutes = express.Router();
  studentRoutes.use(auth.requireRole('student'));
  studentRoutes.get('/progress', async (req, res) => res.json(await learning.progress(req.user.id)));
  studentRoutes.get('/questions/:id', async (req, res) => res.json(await learning.question(req.user.id, req.params.id)));
  studentRoutes.post('/questions/:id/attempt', async (req, res) => res.json(await learning.attempt(req.user.id, req.params.id, req.body?.cardIds)));
  studentRoutes.get('/leaderboard', async (req, res) => res.json(await learning.leaderboard(req.user.className)));
  router.use('/student', studentRoutes);

  const teacherRoutes = express.Router();
  teacherRoutes.use(auth.requireRole('teacher'));
  teacherRoutes.get('/dashboard', async (_req, res) => res.json(await teacher.dashboard()));
  teacherRoutes.get('/questions', async (_req, res) => res.json(await teacher.questions()));
  teacherRoutes.get('/questions/:id', async (req, res) => res.json(await teacher.question(req.params.id)));
  teacherRoutes.post('/questions', async (req, res) => res.status(201).json(await teacher.saveQuestion(null, req.body)));
  teacherRoutes.put('/questions/:id', async (req, res) => res.json(await teacher.saveQuestion(req.params.id, req.body)));
  teacherRoutes.delete('/questions/:id', async (req, res) => {
    await teacher.deleteQuestion(req.params.id);
    res.status(204).end();
  });
  teacherRoutes.get('/students', async (_req, res) => res.json(await teacher.students()));
  teacherRoutes.get('/students/:id', async (req, res) => res.json(await teacher.student(req.params.id)));
  teacherRoutes.post('/students/bulk', async (req, res) => res.status(201).json(await teacher.addStudents(req.body?.students)));
  router.use('/teacher', teacherRoutes);

  router.use((_req, _res) => { throw new HttpError(404, 'Halaman ini tidak ditemukan.'); });
  return router;
}

export async function createApplication({ env = process.env, now = () => new Date(), distPath = defaultDist } = {}) {
  const production = env.NODE_ENV === 'production';
  const demoEnabled = !production && (env.KELASKU_DEMO === '1' || (!env.DATABASE_URL && env.KELASKU_DEMO !== '0'));
  const secureCookie = env.KELASKU_SECURE_COOKIE !== '0' && (production || env.KELASKU_SECURE_COOKIE === '1');
  const repository = createRepository(await openDatabase(env));
  try {
    await initialize(repository, env, demoEnabled, now);
  } catch (error) {
    await repository.close();
    throw error;
  }

  const app = express();
  app.disable('x-powered-by');
  if (env.KELASKU_TRUST_PROXY && /^[1-9]\d?$/.test(env.KELASKU_TRUST_PROXY)) {
    app.set('trust proxy', Number(env.KELASKU_TRUST_PROXY));
  }
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' });
    next();
  });
  app.use('/api', apiRoutes(repository, { demoEnabled, secureCookie, now }));

  if (distPath && existsSync(resolve(distPath, 'index.html'))) {
    app.use(express.static(distPath, { index: false }));
    app.get(/.*/, (req, res, next) => {
      if (req.path.includes('.') || !req.accepts('html')) return next();
      res.set('Cache-Control', 'no-cache');
      return res.sendFile(resolve(distPath, 'index.html'));
    });
  }
  app.use((error, _req, res, _next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.parse.failed' || error instanceof URIError) {
      return res.status(400).json({ error: 'Data permintaan tidak valid.' });
    }
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Data yang dikirim terlalu banyak.' });
    console.error('Permintaan KelasKu gagal:', error.message);
    return res.status(500).json({ error: 'Ada kendala di KelasKu. Coba lagi sebentar, ya.' });
  });
  return { app, close: () => repository.close() };
}

async function run() {
  const { app, close } = await createApplication();
  const port = Number(process.env.PORT ?? 3001);
  const server = app.listen(port, process.env.HOST ?? '0.0.0.0', () => {
    console.log(`API KelasKu siap di port ${server.address().port}.`);
  });
  server.on('error', async (error) => {
    console.error('API KelasKu tidak bisa dimulai:', error.message);
    await close();
    process.exitCode = 1;
  });
  const shutdown = () => server.close(() => close().catch((error) => console.error(error.message)));
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  run().catch((error) => {
    console.error('API KelasKu tidak bisa dimulai:', error.message);
    process.exitCode = 1;
  });
}
