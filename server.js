// ============================================================
// Server Entry Point — Express Application
// Online Examination Management System
// ============================================================
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors    = require('cors');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ----- Middleware -----
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'exam-system-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        httpOnly: true
    }
}));

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// ----- API Routes -----
app.use('/api/auth',    require('./routes/auth'));
app.use('/api/exams',   require('./routes/exam'));
app.use('/api/results', require('./routes/result'));
app.use('/api/admin',   require('./routes/admin'));

// ----- Page Routes (serve HTML files) -----
app.get('/',           (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/dashboard',  (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/exam',       (req, res) => res.sendFile(path.join(__dirname, 'public', 'exam.html')));
app.get('/result',     (req, res) => res.sendFile(path.join(__dirname, 'public', 'result.html')));
app.get('/admin',      (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'login.html')));
app.get('/admin/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'dashboard.html')));
app.get('/admin/exams',     (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'exams.html')));
app.get('/admin/questions', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'questions.html')));
app.get('/admin/results',   (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'results.html')));

// ----- Error Handling -----
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error.' });
});

// ----- Start Server -----
app.listen(PORT, () => {
    console.log(`\n🎓 Online Examination System is running!`);
    console.log(`   → http://localhost:${PORT}`);
    console.log(`   → Admin: http://localhost:${PORT}/admin\n`);
});
