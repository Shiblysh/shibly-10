const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const { connectDB, DEFAULT_CONTENT } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'shibly-portfolio-secret-key-change-in-prod';
const COOKIE_NAME = 'shibly_admin_token';

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Prevent direct access to sensitive files
app.use((req, res, next) => {
  const blocked = ['/atlas-credentials.env', '/.env', '/db.js', '/server.js', '/package.json', '/package-lock.json'];
  if (blocked.includes(req.path)) {
    return res.status(404).send('Not found');
  }
  next();
});

// Auth middleware
function requireAuth(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

// Hidden /login route
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'login.html'));
});

// Auth endpoints
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    const db = await connectDB();
    const user = await db.collection('admin_users').findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ username: user.username, role: user.role }, JWT_SECRET, {
      expiresIn: '7d',
    });

    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({ ok: true, username: user.username });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ authenticated: true, username: req.user.username });
});

// Public content endpoint
app.get('/api/content', async (req, res) => {
  try {
    const db = await connectDB();
    const content = await db.collection('site_content').findOne({ _id: 'main' });
    res.json(content || DEFAULT_CONTENT);
  } catch (err) {
    console.error('GET /api/content error:', err);
    res.status(500).json({ error: 'Failed to load content' });
  }
});

// Protected content update endpoint
app.put('/api/content', requireAuth, async (req, res) => {
  try {
    const payload = req.body || {};
    const db = await connectDB();

    const updateDoc = {
      hero: payload.hero || DEFAULT_CONTENT.hero,
      stats: payload.stats || DEFAULT_CONTENT.stats,
      about: payload.about || DEFAULT_CONTENT.about,
      contact: payload.contact || DEFAULT_CONTENT.contact,
      ctaBanner: payload.ctaBanner || DEFAULT_CONTENT.ctaBanner,
      footer: payload.footer || DEFAULT_CONTENT.footer,
      updatedAt: new Date().toISOString(),
    };

    await db.collection('site_content').updateOne(
      { _id: 'main' },
      { $set: updateDoc },
      { upsert: true }
    );

    res.json({ ok: true, content: { _id: 'main', ...updateDoc } });
  } catch (err) {
    console.error('PUT /api/content error:', err);
    res.status(500).json({ error: 'Failed to save content' });
  }
});

// Contact / SEO audit form submission endpoint
app.post('/api/contact', async (req, res) => {
  try {
    const db = await connectDB();
    const submission = {
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    await db.collection('submissions').insertOne(submission);
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/contact error:', err);
    res.status(500).json({ error: 'Failed to save submission' });
  }
});

// Protected submissions list for admin
app.get('/api/submissions', requireAuth, async (req, res) => {
  try {
    const db = await connectDB();
    const items = await db
      .collection('submissions')
      .find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    res.json(items);
  } catch (err) {
    console.error('GET /api/submissions error:', err);
    res.status(500).json({ error: 'Failed to load submissions' });
  }
});

// Serve static site files
app.use(express.static(path.join(__dirname)));

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(`Hidden admin login available at http://localhost:${PORT}/login`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err);
    process.exit(1);
  });
