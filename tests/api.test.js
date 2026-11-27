import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { seedQuestions } from '../src/business/content.js';
import { createApplication } from '../src/business/server.js';

async function serve(t, settings = {}) {
  const { app, close } = await createApplication({ env: { KELASKU_DB_PATH: ':memory:', ...settings }, distPath: null });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => close().then(() => error ? reject(error) : resolve(), reject));
  }));
  const url = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, { method = 'GET', body, cookie, headers = {} } = {}) {
    const response = await fetch(`${url}${path}`, {
      method,
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = response.status === 204 ? null : await response.json();
    return { status: response.status, data, cookie: response.headers.get('Set-Cookie') };
  }
  return request;
}

async function demo(request, role) {
  const result = await request('/auth/demo', { method: 'POST', body: { role } });
  assert.equal(result.status, 200);
  assert.equal(result.data.user.role, role);
  assert.match(result.cookie, /HttpOnly/i);
  assert.match(result.cookie, /SameSite=Strict/i);
  return { cookie: result.cookie.split(';')[0], user: result.data.user };
}

test('authentication scopes endpoints to the account role and revokes the session', async (t) => {
  const request = await serve(t);
  assert.deepEqual((await request('/health')).data, { status: 'ok', storage: 'sqlite' });
  assert.deepEqual((await request('/auth/me')).data, { user: null, demo: true });
  assert.equal((await request('/student/progress')).status, 401);
  assert.equal((await request('/auth/demo', { method: 'POST', body: { role: 'student' }, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  const { user, cookie } = await demo(request, 'student');
  assert.equal(user.username, 'rafli');
  assert.equal('passwordHash' in user, false);
  assert.deepEqual((await request('/auth/me', { cookie })).data, { user, demo: true });
  assert.equal((await request('/teacher/dashboard', { cookie })).status, 403);
  assert.equal((await request('/auth/logout', { cookie, method: 'POST' })).status, 204);
  assert.equal((await request('/student/progress', { cookie })).status, 401);
});

test('student submits three cards, earns stars once and unlocks the next level', async (t) => {
  const request = await serve(t);
  const { cookie, user } = await demo(request, 'student');
  const progress = () => request('/student/progress', { cookie });
  const questionPath = (id) => `/student/questions/${id}`;
  const attempt = (id, cardIds) => request(`${questionPath(id)}/attempt`, { method: 'POST', body: { cardIds }, cookie });
  const [first, ...remaining] = seedQuestions.filter(({ level }) => level === 1);
  const nextLevel = seedQuestions.find(({ level }) => level === 2);
  const initial = (await progress()).data;
  assert.deepEqual(initial.levels.map(({ total, locked }) => [total, locked]), [[10, false], [10, true], [10, true]]);
  assert.equal(initial.stars, 0);
  assert.equal((await request(questionPath(nextLevel.id), { cookie })).status, 403);
  const challenge = (await request(questionPath(first.id), { cookie })).data;
  assert.equal(challenge.completed, false);
  assert.equal('answers' in challenge, false);
  assert.equal('explanation' in challenge, false);
  assert.deepEqual(Object.keys(challenge.cards[0]).sort(), ['id', 'text']);
  assert.equal((await attempt(first.id, [first.answers[0][0]])).status, 400);
  assert.equal((await attempt(first.id, ['missing-a', 'missing-b', 'missing-c'])).status, 400);
  const [a, b, c] = first.answers[0];
  const incorrect = (await attempt(first.id, [c, a, b])).data;
  assert.equal(incorrect.correct, false);
  assert.equal(incorrect.constraints.C5, false);
  assert.equal(incorrect.stars, 0);
  assert.ok(incorrect.hint);
  assert.ok(incorrect.incorrectSlots.length);

  const submissions = await Promise.all(first.answers.slice(0, 2).map((answer) => attempt(first.id, answer)));
  assert.ok(submissions.every((submission) => submission.status === 200 && submission.data.correct));
  assert.equal(submissions.reduce((total, submission) => total + submission.data.stars, 0), 2);
  assert.equal((await progress()).data.completed, 1);
  for (const question of remaining) assert.equal((await attempt(question.id, question.answers[0])).data.correct, true);

  const updated = (await progress()).data;
  assert.equal(updated.completed, 10);
  assert.equal(updated.stars, 29);
  assert.equal(updated.levels[1].locked, false);
  assert.equal(updated.levels[2].locked, true);
  assert.equal((await request(questionPath(nextLevel.id), { cookie })).status, 200);
  const { entries } = (await request('/student/leaderboard', { cookie })).data;
  assert.ok(entries.every((entry) => entry.className === user.className));
  assert.equal(entries.find((entry) => entry.id === user.id).stars, 29);
});

test('teachers manage questions and bulk-create accounts atomically', async (t) => {
  const request = await serve(t);
  const { cookie } = await demo(request, 'teacher');
  assert.equal((await request('/student/progress', { cookie })).status, 403);
  const list = await request('/teacher/questions', { cookie });
  assert.equal(list.data.questions.length, 30);
  const template = list.data.questions[0];
  assert.ok(template.answers.length > 1);
  assert.equal((await request('/teacher/questions', { method: 'POST', body: { ...template, answers: [] }, cookie })).status, 400);
  const created = await request('/teacher/questions', { method: 'POST', body: { ...template, title: 'Cerita baru' }, cookie });
  assert.equal(created.status, 201);
  const detailPath = `/teacher/questions/${created.data.question.id}`;
  assert.equal((await request(detailPath, { cookie })).data.question.title, 'Cerita baru');
  const edited = await request(detailPath, { method: 'PUT', body: { ...created.data.question, title: 'Cerita yang diubah' }, cookie });
  assert.equal(edited.data.question.title, 'Cerita yang diubah');
  assert.equal(edited.data.question.position, created.data.question.position);
  assert.equal((await request(detailPath, { method: 'DELETE', cookie })).status, 204);
  assert.equal((await request(detailPath, { cookie })).status, 404);

  const password = randomBytes(16).toString('hex');
  const student = { name: 'Murid Uji', username: 'murid.uji', className: '4C', password };
  const bulk = (students) => request('/teacher/students/bulk', { method: 'POST', body: { students }, cookie });
  assert.equal((await bulk([student, { ...student, username: 'rafli' }])).status, 409);
  assert.equal((await request('/teacher/students', { cookie })).data.students.some(({ username }) => username === student.username), false);
  const added = await bulk([student]);
  assert.equal(added.status, 201);
  const [profile] = added.data.students;
  assert.equal('password' in profile || 'passwordHash' in profile, false);
  const credentials = { username: 'MURID.UJI', password, role: 'student' };
  const loggedIn = await request('/auth/login', { method: 'POST', body: credentials });
  assert.equal(loggedIn.data.user.id, profile.id);
  assert.equal((await request('/auth/login', { method: 'POST', body: { ...credentials, role: 'teacher' } })).status, 401);
  const analytics = (await request(`/teacher/students/${profile.id}`, { cookie })).data;
  assert.equal(analytics.student.className, '4C');
  assert.equal(analytics.constraints.length, 5);
  const dashboard = (await request('/teacher/dashboard', { cookie })).data;
  assert.equal(dashboard.constraints.length, 5);
  assert.ok(dashboard.impasses.some(({ name, failedCount }) => name === 'Laras' && failedCount === 3));
});

test('local persistence survives reopen with administrator bootstrap and demo disabled in production', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'kelasku-api-'));
  const settings = {
    NODE_ENV: 'production',
    KELASKU_DEMO: '1',
    KELASKU_DB_PATH: join(folder, 'test.sqlite'),
    KELASKU_ADMIN_USERNAME: 'tes.guru',
    KELASKU_ADMIN_PASSWORD: randomBytes(16).toString('hex'),
  };
  try {
    await t.test('initial application', async (subtest) => {
      const request = await serve(subtest, settings);
      assert.deepEqual((await request('/auth/me')).data, { user: null, demo: false });
      assert.equal((await request('/auth/demo', { method: 'POST', body: { role: 'teacher' } })).status, 404);
      const { cookie, status } = await request('/auth/login', { method: 'POST', body: { role: 'teacher', username: settings.KELASKU_ADMIN_USERNAME, password: settings.KELASKU_ADMIN_PASSWORD } });
      assert.equal(status, 200);
      assert.match(cookie, /\bSecure\b/i);
      const payload = { ...seedQuestions[0], title: 'Tersimpan setelah restart' };
      assert.equal((await request('/teacher/questions', { method: 'POST', body: payload, cookie: cookie.split(';')[0] })).status, 201);
    });
    await t.test('reopened application', async (subtest) => {
      const request = await serve(subtest, settings);
      const { cookie } = await request('/auth/login', { method: 'POST', body: { role: 'teacher', username: settings.KELASKU_ADMIN_USERNAME, password: settings.KELASKU_ADMIN_PASSWORD } });
      const { data } = await request('/teacher/questions', { cookie: cookie.split(';')[0] });
      assert.equal(data.questions.length, 31);
      assert.ok(data.questions.some(({ title }) => title === 'Tersimpan setelah restart'));
    });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
