const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';
const ADMIN_KEY = process.env.ADMIN_KEY || 'myadminsecret';
const DB_FILE = process.env.DATABASE_FILE || path.join(__dirname, 'database.db');

// ensure DB file exists
const dbExists = fs.existsSync(DB_FILE);
const db = new sqlite3.Database(DB_FILE);

db.serialize(() => {
  if (!dbExists) {
    db.run(`CREATE TABLE tradespeople (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT UNIQUE,
      password TEXT,
      verified INTEGER DEFAULT 0
    );`);
    db.run(`CREATE TABLE clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      description TEXT
    );`);
    db.run(`CREATE TABLE reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tradesperson_id INTEGER,
      client_id INTEGER,
      rating INTEGER,
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );`);
    console.log('Database created and tables initialized.');
  }
});

const app = express();
app.use(cors());
app.use(express.json());

// helper promisified db functions
function run(sql, params=[]) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}
function get(sql, params=[]) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}
function all(sql, params=[]) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

// auth middleware
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: 'No token' });
  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(403).json({ error: 'Invalid token' });
  }
}

// Signup
app.post('/signup', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Missing fields' });
  try {
    const hashed = await bcrypt.hash(password, 10);
    await run('INSERT INTO tradespeople (name, email, password) VALUES (?, ?, ?)', [name, email, hashed]);
    res.json({ success: true, message: 'Account created. Waiting verification.' });
  } catch (err) {
    res.status(400).json({ error: 'Email already exists or invalid' });
  }
});

// Login
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Missing fields' });
  try {
    const user = await get('SELECT * FROM tradespeople WHERE email = ?', [email]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, name: user.name, verified: user.verified }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add review (auth required)
app.post('/reviews', auth, async (req, res) => {
  const { clientName, rating, comment } = req.body;
  if (!clientName || !rating) return res.status(400).json({ error: 'Missing fields' });
  try {
    // find or create client
    let client = await get('SELECT * FROM clients WHERE name = ?', [clientName]);
    if (!client) {
      const info = await run('INSERT INTO clients (name) VALUES (?)', [clientName]);
      client = await get('SELECT * FROM clients WHERE id = ?', [info.lastID]);
    }
    await run('INSERT INTO reviews (tradesperson_id, client_id, rating, comment) VALUES (?, ?, ?, ?)', [req.user.id, client.id, rating, comment || '']);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Search clients
app.get('/clients', async (req, res) => {
  const q = `%${req.query.q || ''}%`;
  try {
    const clients = await all(
      "SELECT c.*, AVG(r.rating) as avgRating FROM clients c LEFT JOIN reviews r ON c.id = r.client_id WHERE c.name LIKE ? GROUP BY c.id",
      [q]
    );
    res.json(clients);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Client details + reviews
app.get('/clients/:id', async (req, res) => {
  try {
    const client = await get('SELECT * FROM clients WHERE id = ?', [req.params.id]);
    if (!client) return res.status(404).json({ error: 'Client not found' });
    const reviews = await all(
      "SELECT r.*, t.name as tradesperson_name FROM reviews r JOIN tradespeople t ON r.tradesperson_id = t.id WHERE r.client_id = ? ORDER BY r.created_at DESC",
      [req.params.id]
    );
    res.json({ client, reviews });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin routes (protected by ADMIN_KEY header)
app.use('/admin', (req, res, next) => {
  const key = req.headers['x-admin-key'];
  if (!key || key !== ADMIN_KEY) return res.status(403).json({ error: 'Unauthorized' });
  next();
});

app.get('/admin/tradespeople', async (req, res) => {
  try {
    const rows = await all('SELECT id, name, email, verified FROM tradespeople ORDER BY verified DESC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/verify/:id', async (req, res) => {
  try {
    await run('UPDATE tradespeople SET verified = 1 WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/admin/delete/:id', async (req, res) => {
  try {
    await run('DELETE FROM tradespeople WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
