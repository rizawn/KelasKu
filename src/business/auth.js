import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const cookieName = 'kelasku_session';
const sessionAge = 12 * 60 * 60 * 1000;
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...profile } = user;
  return profile;
}

function textValue(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${field} wajib diisi, maksimal ${maxLength} karakter.`);
  }
  return value.trim();
}

function normalizeUsername(value) {
  const username = textValue(value, 'Nama pengguna', 32).toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    throw new HttpError(400, 'Nama pengguna harus terdiri dari 3–32 huruf, angka, titik, garis bawah, atau tanda hubung.');
  }
  return username;
}

export function validateAccount(input) {
  const name = textValue(input?.name, 'Nama', 70);
  const username = normalizeUsername(input?.username);
  const className = textValue(input?.className, 'Kelas', 24);
  const password = input?.password;
  if (typeof password !== 'string' || password.length < 8 || password.length > 128 || !password.trim()) {
    throw new HttpError(400, 'Kata sandi harus terdiri dari 8–128 karakter.');
  }
  return { name, username, className, password };
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const digest = await derive(password, salt, 64);
  return `${salt}:${digest.toString('hex')}`;
}

async function passwordMatches(password, hash) {
  const [salt, digest] = hash.split(':');
  return timingSafeEqual(await derive(password, salt, 64), Buffer.from(digest, 'hex'));
}

export function makeAccount({ name, username, className, passwordHash, role, avatar, id = randomUUID() }) {
  return { id, name, username, className, passwordHash, role, avatar };
}

const tokenHash = (token) => createHash('sha256').update(token).digest('hex');

function sessionToken(req) {
  const cookie = req.headers.cookie?.split(';').map((value) => value.trim()).find((value) => value.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export function createAuth(repository, { demoEnabled, secureCookie, now }) {
  const cookieOptions = { httpOnly: true, secure: secureCookie, sameSite: 'strict', path: '/' };
  const limits = new Map();
  const limitWindow = 60_000;

  function throttle(ip) {
    const time = now().getTime();
    const limit = limits.get(ip);
    if (limit?.until > time) {
      if (limit.requests >= 30) throw new HttpError(429, 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
      limit.requests += 1;
      return;
    }
    if (limits.size >= 2_000) {
      for (const [key, value] of limits) if (value.until <= time) limits.delete(key);
      if (limits.size >= 2_000) throw new HttpError(429, 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
    }
    limits.set(ip, { requests: 1, until: time + limitWindow });
  }

  async function startSession(req, res, user) {
    const token = randomBytes(32).toString('hex');
    const oldToken = sessionToken(req);
    const startedAt = now();
    await repository.transaction(async (transaction) => {
      if (oldToken) await transaction.removeSession(tokenHash(oldToken));
      await transaction.removeExpiredSessions(startedAt.toISOString());
      await transaction.addSession(tokenHash(token), user.id, new Date(startedAt.getTime() + sessionAge).toISOString());
    });
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionAge });
    res.json({ user: publicUser(user) });
  }

  return {
    async read(req, _res, next) {
      const token = sessionToken(req);
      req.user = token ? await repository.userBySession(tokenHash(token), now().toISOString()) : null;
      next();
    },
    requireRole(role) {
      return (req, _res, next) => {
        if (!req.user) throw new HttpError(401, 'Masuk terlebih dahulu untuk melanjutkan.');
        if (req.user.role !== role) throw new HttpError(403, 'Halaman ini tidak tersedia untuk akunmu.');
        next();
      };
    },
    async login(req, res) {
      throttle(req.ip);
      const username = normalizeUsername(req.body?.username);
      const { password, role } = req.body;
      if (typeof password !== 'string' || password.length < 1 || password.length > 128 || !['teacher', 'student'].includes(role)) {
        throw new HttpError(400, 'Periksa kata sandi dan pilihan peranmu.');
      }
      const user = await repository.userByUsername(username);
      const matched = await passwordMatches(password, user?.passwordHash ?? dummyHash);
      if (!user || user.role !== role || !matched) throw new HttpError(401, 'Nama pengguna, kata sandi, atau peran belum cocok.');
      await startSession(req, res, user);
    },
    async demo(req, res) {
      if (!demoEnabled) throw new HttpError(404, 'Akun demo tidak tersedia.');
      throttle(req.ip);
      const role = req.body?.role;
      if (!['teacher', 'student'].includes(role)) throw new HttpError(400, 'Pilih peran siswa atau guru.');
      const user = await repository.userById(`demo-${role}`);
      if (!user || user.role !== role) throw new HttpError(404, 'Akun demo tidak tersedia.');
      await startSession(req, res, user);
    },
    async logout(req, res) {
      const token = sessionToken(req);
      if (token) await repository.removeSession(tokenHash(token));
      res.clearCookie(cookieName, cookieOptions);
      res.status(204).end();
    },
  };
}
