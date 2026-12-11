const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, 'atlas-credentials.env') });
dotenv.config({ path: path.join(__dirname, '.env') });

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || 'shibly_portfolio';
const LOCAL_DB_PATH = path.join(__dirname, 'data', 'local-db.json');

let client;
let db;

const DEFAULT_CONTENT = {
  _id: 'main',
  hero: {
    badge: 'Available for Local, E-commerce & Global SEO',
    title: 'Best Local SEO expert in Bangladesh',
    subtitle:
      'Looking for the best Local SEO expert in Bangladesh? Kawsar Hossain Shibly helps local service businesses and e-commerce stores climb to #1 on Google Maps, organic search, and AI Answer Engines.',
    primaryCta: 'Get a Free SEO Audit',
    secondaryCta: 'View Case Studies',
  },
  stats: {
    experience: '5+ Years',
    clients: '40+ Clients',
    growth: '3.2x Avg. ROI',
  },
  about: {
    title: 'About Kawsar Hossain Shibly',
    bio: 'I am an SEO strategist and digital marketer focused on technical SEO, content architecture, and measurable organic growth.',
    mission:
      'Every campaign is built on transparent reporting, clean technical foundations, and sustainable search visibility.',
  },
  contact: {
    email: 'contact@kawsarshibly.com',
    phone: '+880 1700-000000',
    location: 'Dhaka, Bangladesh',
    whatsapp: 'https://wa.me/8801700000000',
  },
  ctaBanner: {
    title: 'Ready to Grow Your Organic Traffic?',
    subtitle:
      'Book a free 15-minute discovery call or request a custom SEO audit for your website.',
    buttonText: 'Request Free Audit',
  },
  footer: {
    tagline: 'Helping brands win organic search with technical precision and content strategy.',
    copyright: '© 2026 Kawsar Hossain Shibly. All rights reserved.',
  },
  updatedAt: new Date().toISOString(),
};

function createLocalDb() {
  fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    fs.writeFileSync(
      LOCAL_DB_PATH,
      JSON.stringify({ site_content: [], admin_users: [], submissions: [] }, null, 2)
    );
  }

  const readStore = () => JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf8'));
  const writeStore = (data) => fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2));

  return {
    collection(name) {
      return {
        async findOne(query) {
          const store = readStore();
          const list = store[name] || [];
          return list.find((item) => Object.entries(query).every(([k, v]) => item[k] === v)) || null;
        },
        async insertOne(doc) {
          const store = readStore();
          store[name] = store[name] || [];
          store[name].push(doc);
          writeStore(store);
          return { insertedId: doc._id || Date.now().toString() };
        },
        async updateOne(query, update, options = {}) {
          const store = readStore();
          store[name] = store[name] || [];
          const idx = store[name].findIndex((item) =>
            Object.entries(query).every(([k, v]) => item[k] === v)
          );
          if (idx !== -1) {
            store[name][idx] = { ...store[name][idx], ...(update.$set || {}) };
          } else if (options.upsert) {
            store[name].push({ ...query, ...(update.$set || {}) });
          }
          writeStore(store);
          return { acknowledged: true };
        },
        find() {
          const store = readStore();
          let list = [...(store[name] || [])];
          return {
            sort() {
              list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
              return this;
            },
            limit(n) {
              list = list.slice(0, n);
              return this;
            },
            async toArray() {
              return list;
            },
          };
        },
      };
    },
  };
}

async function connectDB() {
  if (db) return db;

  if (MONGODB_URI) {
    try {
      client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      await client.connect();
      db = client.db(DB_NAME);
      console.log('Connected to MongoDB Atlas');
      await seedDefaults(db);
      return db;
    } catch (err) {
      console.warn('MongoDB Atlas unreachable, falling back to local JSON store:', err.message);
    }
  }

  db = createLocalDb();
  await seedDefaults(db);
  return db;
}

async function seedDefaults(database) {
  const contentCol = database.collection('site_content');
  const existingContent = await contentCol.findOne({ _id: 'main' });
  if (!existingContent) {
    await contentCol.insertOne(DEFAULT_CONTENT);
  }

  const usersCol = database.collection('admin_users');
  const adminUsername = process.env.ADMIN_USERNAME || 'admin';
  const existingAdmin = await usersCol.findOne({ username: adminUsername });
  if (!existingAdmin) {
    const defaultPassword = process.env.ADMIN_PASSWORD || 'shibly2026';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);
    await usersCol.insertOne({
      username: adminUsername,
      passwordHash,
      role: 'admin',
      createdAt: new Date().toISOString(),
    });
  }
}

module.exports = { connectDB, DEFAULT_CONTENT };
