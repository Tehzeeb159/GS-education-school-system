import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET;
const PROD = process.env.NODE_ENV === 'production';

if (!MONGODB_URI) { console.error('MONGODB_URI is missing. Set it in the environment (.env or Render settings).'); process.exit(1); }
if (!JWT_SECRET || JWT_SECRET.length < 16) { console.error('JWT_SECRET is missing or too short (use at least 16 random characters).'); process.exit(1); }

const CAMPUSES = ['kids', 'boys', 'girls'];
const COLLECTIONS = ['students', 'attendance', 'invoices', 'staff', 'marks', 'settings', 'diary', 'fund', 'admission', 'remlog', 'otherfund', 'monthly', 'staffatt', 'fines'];

/* ---------- Models ---------- */
const docSchema = new mongoose.Schema(
  { campus: String, coll: String, key: String, data: { type: mongoose.Schema.Types.Mixed, default: {} } },
  { timestamps: true, minimize: false }
);
docSchema.index({ campus: 1, coll: 1, key: 1 }, { unique: true });
const Doc = mongoose.model('Doc', docSchema);

const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true, lowercase: true, trim: true },
  hash: { type: String, required: true },
  tokenVersion: { type: Number, default: 0 }
}, { timestamps: true });
const User = mongoose.model('User', userSchema);

/* ---------- App ---------- */
const app = express();
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'"],
      'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': PROD ? [] : null
    }
  }
}));
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------- Auth ---------- */
const COOKIE = 'gs_token';
const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: 1000 * 60 * 60 * 12, path: '/' };
const sign = u => jwt.sign({ id: String(u._id), v: u.tokenVersion }, JWT_SECRET, { expiresIn: '12h' });

const auth = wrap(async (req, res, next) => {
  const t = req.cookies[COOKIE];
  if (!t) return res.status(401).json({ error: 'Please log in.' });
  let p;
  try { p = jwt.verify(t, JWT_SECRET); } catch { return res.status(401).json({ error: 'Session expired. Please log in again.' }); }
  const u = await User.findById(p.id);
  if (!u || u.tokenVersion !== p.v) return res.status(401).json({ error: 'Session expired. Please log in again.' });
  req.user = u;
  next();
});

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please wait 15 minutes and try again.' } });

app.post('/api/auth/login', loginLimiter, wrap(async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const u = await User.findOne({ username });
  const ok = u && await bcrypt.compare(password, u.hash);
  if (!ok) return res.status(401).json({ error: 'Wrong username or password.' });
  res.cookie(COOKIE, sign(u), cookieOpts);
  res.json({ username: u.username });
}));

app.post('/api/auth/logout', (req, res) => { res.clearCookie(COOKIE, { ...cookieOpts, maxAge: undefined }); res.json({ ok: true }); });

app.get('/api/auth/me', auth, (req, res) => res.json({ username: req.user.username }));

app.post('/api/auth/password', auth, wrap(async (req, res) => {
  const { current = '', next = '' } = req.body || {};
  if (!(await bcrypt.compare(String(current), req.user.hash))) return res.status(400).json({ error: 'Current password is wrong.' });
  if (String(next).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  req.user.hash = await bcrypt.hash(String(next), 10);
  req.user.tokenVersion += 1;
  await req.user.save();
  res.cookie(COOKIE, sign(req.user), cookieOpts);
  res.json({ ok: true });
}));

/* ---------- Data API ---------- */
const data = express.Router();
data.use(auth);
data.param('campus', (req, res, next, v) => CAMPUSES.includes(v) ? next() : res.status(404).json({ error: 'Unknown campus.' }));
data.param('coll', (req, res, next, v) => COLLECTIONS.includes(v) ? next() : res.status(404).json({ error: 'Unknown collection.' }));
data.param('key', (req, res, next, v) => (/^[\w\-|:.]{1,200}$/.test(v) ? next() : res.status(400).json({ error: 'Bad id.' })));

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);

// Everything for one campus in one call: { students:{id:{...}}, attendance:{...}, ... }
async function loadCampus(campus) {
  const out = Object.fromEntries(COLLECTIONS.map(c => [c, {}]));
  const rows = await Doc.find({ campus }).lean();
  for (const r of rows) if (out[r.coll]) out[r.coll][r.key] = r.data;
  return out;
}

data.get('/:campus', wrap(async (req, res) => res.json(await loadCampus(req.params.campus))));

// Replace the whole campus (restore a backup)
data.put('/:campus', wrap(async (req, res) => {
  const body = req.body;
  if (!isObj(body)) return res.status(400).json({ error: 'Backup file is not valid.' });
  const ops = [];
  for (const c of COLLECTIONS) {
    const m = body[c];
    if (m === undefined) continue;
    if (!isObj(m)) return res.status(400).json({ error: `Backup section "${c}" is not valid.` });
    for (const [k, v] of Object.entries(m)) {
      if (!/^[\w\-|:.]{1,200}$/.test(k) || !isObj(v)) return res.status(400).json({ error: `Backup has a bad record in "${c}".` });
      ops.push({ replaceOne: { filter: { campus: req.params.campus, coll: c, key: k }, replacement: { campus: req.params.campus, coll: c, key: k, data: v }, upsert: true } });
    }
  }
  await Doc.deleteMany({ campus: req.params.campus });
  if (ops.length) await Doc.bulkWrite(ops, { ordered: false });
  res.json({ ok: true, records: ops.length });
}));

// Erase the whole campus
data.delete('/:campus', wrap(async (req, res) => { await Doc.deleteMany({ campus: req.params.campus }); res.json({ ok: true }); }));

// Set (replace) one record
data.put('/:campus/:coll/:key', wrap(async (req, res) => {
  if (!isObj(req.body)) return res.status(400).json({ error: 'Record must be an object.' });
  const { campus, coll, key } = req.params;
  await Doc.updateOne({ campus, coll, key }, { $set: { data: req.body } }, { upsert: true });
  res.json({ ok: true });
}));

// Merge fields into one record
data.patch('/:campus/:coll/:key', wrap(async (req, res) => {
  if (!isObj(req.body)) return res.status(400).json({ error: 'Record must be an object.' });
  const { campus, coll, key } = req.params;
  const cur = await Doc.findOne({ campus, coll, key }).lean();
  const merged = { ...(cur?.data || {}), ...req.body };
  await Doc.updateOne({ campus, coll, key }, { $set: { data: merged } }, { upsert: true });
  res.json({ ok: true });
}));

data.delete('/:campus/:coll/:key', wrap(async (req, res) => {
  const { campus, coll, key } = req.params;
  await Doc.deleteOne({ campus, coll, key });
  res.json({ ok: true });
}));

app.use('/api/data', data);

/* ---------- Optional AI helper (only if ANTHROPIC_API_KEY is set) ---------- */
app.post('/api/ai/ask', auth, wrap(async (req, res) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'The AI helper is not switched on for this school yet.' });
  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-12).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 6000) })) : [];
  if (!messages.length) return res.status(400).json({ error: 'No question was sent.' });
  const system = 'You are a helpful assistant for GS Education System, a school in Pakistan. Write short, polite, clear messages. Use simple English. Never invent facts. School data for context:\n' + String(req.body?.context || '').slice(0, 4000);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 800, system, messages })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return res.status(502).json({ error: j?.error?.message || 'The AI service returned an error.' });
  res.json({ text: (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n') });
}));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

/* ---------- Serve the React app ---------- */
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  app.get('/', (req, res) => res.send('API is running. Build the client (npm run build) to see the website.'));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

/* ---------- Start ---------- */
async function seedAdmin() {
  if (await User.countDocuments()) return;
  const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!username || password.length < 8) {
    console.error('No users exist yet. Set ADMIN_USERNAME and ADMIN_PASSWORD (min 8 characters) so the first login can be created.');
    process.exit(1);
  }
  await User.create({ username, hash: await bcrypt.hash(password, 10) });
  console.log(`Created first login: ${username}`);
}

await mongoose.connect(MONGODB_URI);
await Doc.init(); await User.init();
await seedAdmin();
app.listen(PORT, () => console.log(`GS Education System running on port ${PORT}`));
