const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure directories exist
const uploadsDir = path.join(__dirname, 'uploads');
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// Database setup
const db = new Database(path.join(dataDir, 'staff.db'));

// Initialize database tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    start_date DATE,
    status TEXT DEFAULT 'active',
    position TEXT,
    performance INTEGER DEFAULT 50,
    growth_potential INTEGER DEFAULT 50,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    date DATE,
    file_path TEXT,
    file_type TEXT,
    original_name TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE
  );
`);

// Create default admin user if none exists
const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
if (!adminExists) {
  const hashedPassword = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (username, password, name) VALUES (?, ?, ?)').run('admin', hashedPassword, 'Administrator');
  console.log('Default admin user created. Username: admin, Password: admin123');
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

app.use(session({
  secret: process.env.SESSION_SECRET || 'brc-staff-manager-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, // Set to true if using HTTPS
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /pdf|doc|docx|png|jpg|jpeg|gif|txt|xlsx|xls/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) {
      return cb(null, true);
    }
    cb(new Error('Invalid file type'));
  }
});

// Auth middleware
const requireAuth = (req, res, next) => {
  if (req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

// ============ AUTH ROUTES ============

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  
  if (user && bcrypt.compareSync(password, user.password)) {
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ success: true, user: { id: user.id, username: user.username, name: user.name } });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (req.session.userId) {
    const user = db.prepare('SELECT id, username, name FROM users WHERE id = ?').get(req.session.userId);
    res.json({ user });
  } else {
    res.status(401).json({ error: 'Not logged in' });
  }
});

app.post('/api/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  
  if (!bcrypt.compareSync(currentPassword, user.password)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  
  const hashedPassword = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, req.session.userId);
  
  res.json({ success: true });
});

// ============ STAFF ROUTES ============

app.get('/api/staff', requireAuth, (req, res) => {
  const staff = db.prepare(`
    SELECT s.*, 
           COUNT(d.id) as document_count,
           SUM(CASE WHEN d.category = 'infraction' THEN 1 ELSE 0 END) as infraction_count,
           SUM(CASE WHEN d.category = 'lateness' THEN 1 ELSE 0 END) as lateness_count
    FROM staff s
    LEFT JOIN documents d ON s.id = d.staff_id
    GROUP BY s.id
    ORDER BY s.last_name, s.first_name
  `).all();
  
  res.json(staff);
});

app.get('/api/staff/:id', requireAuth, (req, res) => {
  const staff = db.prepare('SELECT * FROM staff WHERE id = ?').get(req.params.id);
  
  if (!staff) {
    return res.status(404).json({ error: 'Staff member not found' });
  }
  
  const documents = db.prepare('SELECT * FROM documents WHERE staff_id = ? ORDER BY date DESC').all(req.params.id);
  
  res.json({ ...staff, documents });
});

app.post('/api/staff', requireAuth, (req, res) => {
  const { first_name, last_name, email, phone, start_date, status, position, performance, growth_potential, notes } = req.body;
  
  const result = db.prepare(`
    INSERT INTO staff (first_name, last_name, email, phone, start_date, status, position, performance, growth_potential, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(first_name, last_name, email, phone, start_date, status || 'active', position, performance || 50, growth_potential || 50, notes);
  
  const newStaff = db.prepare('SELECT * FROM staff WHERE id = ?').get(result.lastInsertRowid);
  res.json(newStaff);
});

app.put('/api/staff/:id', requireAuth, (req, res) => {
  const { first_name, last_name, email, phone, start_date, status, position, performance, growth_potential, notes } = req.body;
  
  db.prepare(`
    UPDATE staff 
    SET first_name = ?, last_name = ?, email = ?, phone = ?, start_date = ?, 
        status = ?, position = ?, performance = ?, growth_potential = ?, notes = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(first_name, last_name, email, phone, start_date, status, position, performance, growth_potential, notes, req.params.id);
  
  const updatedStaff = db.prepare('SELECT * FROM staff WHERE id = ?').get(req.params.id);
  res.json(updatedStaff);
});

app.delete('/api/staff/:id', requireAuth, (req, res) => {
  // Delete associated files
  const documents = db.prepare('SELECT file_path FROM documents WHERE staff_id = ?').all(req.params.id);
  documents.forEach(doc => {
    if (doc.file_path) {
      const filePath = path.join(uploadsDir, doc.file_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  });
  
  db.prepare('DELETE FROM documents WHERE staff_id = ?').run(req.params.id);
  db.prepare('DELETE FROM staff WHERE id = ?').run(req.params.id);
  
  res.json({ success: true });
});

// ============ DOCUMENT ROUTES ============

app.get('/api/staff/:staffId/documents', requireAuth, (req, res) => {
  const documents = db.prepare('SELECT * FROM documents WHERE staff_id = ? ORDER BY date DESC').all(req.params.staffId);
  res.json(documents);
});

app.post('/api/staff/:staffId/documents', requireAuth, upload.single('file'), (req, res) => {
  const { category, name, date, description } = req.body;
  const staffId = req.params.staffId;
  
  let filePath = null;
  let fileType = null;
  let originalName = null;
  
  if (req.file) {
    filePath = req.file.filename;
    originalName = req.file.originalname;
    const ext = path.extname(req.file.originalname).toLowerCase().slice(1);
    fileType = ['pdf'].includes(ext) ? 'pdf' : ['doc', 'docx'].includes(ext) ? 'doc' : 'img';
  }
  
  const result = db.prepare(`
    INSERT INTO documents (staff_id, category, name, date, file_path, file_type, original_name, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(staffId, category, name, date, filePath, fileType || 'pdf', originalName, description);
  
  const newDoc = db.prepare('SELECT * FROM documents WHERE id = ?').get(result.lastInsertRowid);
  res.json(newDoc);
});

app.delete('/api/documents/:id', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  
  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }
  
  // Delete file if exists
  if (doc.file_path) {
    const filePath = path.join(uploadsDir, doc.file_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  
  db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

app.get('/api/documents/:id/download', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  
  if (!doc || !doc.file_path) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  const filePath = path.join(uploadsDir, doc.file_path);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found on disk' });
  }
  
  res.download(filePath, doc.original_name || doc.file_path);
});

// ============ STATS ROUTE ============

app.get('/api/stats', requireAuth, (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as count FROM staff').get().count;
  const active = db.prepare("SELECT COUNT(*) as count FROM staff WHERE status = 'active'").get().count;
  const probation = db.prepare("SELECT COUNT(*) as count FROM staff WHERE status = 'probation'").get().count;
  const terminated = db.prepare("SELECT COUNT(*) as count FROM staff WHERE status = 'terminated'").get().count;
  const highPotential = db.prepare("SELECT COUNT(*) as count FROM staff WHERE growth_potential >= 70 AND status != 'terminated'").get().count;
  
  res.json({ total, active, probation, terminated, highPotential });
});

// ============ EXPORT ROUTE ============

app.get('/api/export', requireAuth, (req, res) => {
  const staff = db.prepare('SELECT * FROM staff').all();
  const documents = db.prepare('SELECT * FROM documents').all();
  
  const exportData = {
    exportDate: new Date().toISOString(),
    staff: staff.map(s => ({
      ...s,
      documents: documents.filter(d => d.staff_id === s.id)
    }))
  };
  
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename=brc-staff-export-${new Date().toISOString().split('T')[0]}.json`);
  res.json(exportData);
});

// Serve the main app
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   BRC Parkview Staff Manager                               ║
║   Server running on http://localhost:${PORT}                  ║
║                                                            ║
║   Default Login:                                           ║
║   Username: admin                                          ║
║   Password: admin123                                       ║
║                                                            ║
║   Please change your password after first login!           ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
  `);
});
