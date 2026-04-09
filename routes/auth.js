// ============================================================
// Auth Routes — Login / Logout / Session Check
// ============================================================
const express = require('express');
const bcrypt  = require('bcryptjs');
const pool    = require('../config/db');
const router  = express.Router();

// ----- Student Login (Demo Mode: Auto-signup & Ignore Password) -----
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        // Try to find user
        let [rows] = await pool.query('SELECT * FROM STUDENT WHERE email = ?', [email]);
        let student;

        if (rows.length === 0) {
            // Demo Mode: Auto-signup new users
            console.log(`Demo Mode: Creating new student for ${email}`);
            const defaultName = email.split('@')[0]; // Use first part of email as name
            const placeholderPassword = await bcrypt.hash('student123', 10);
            
            const [result] = await pool.query(
                'INSERT INTO STUDENT (name, email, password) VALUES (?, ?, ?)',
                [defaultName, email, placeholderPassword]
            );
            
            student = {
                student_id: result.insertId,
                name:       defaultName,
                email:      email
            };
        } else {
            // Demo Mode: Allow any password for existing users
            student = rows[0];
        }

        // Store student info in session (exclude password)
        req.session.student = {
            student_id: student.student_id,
            name:       student.name,
            email:      student.email
        };

        res.json({ success: true, student: req.session.student });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Server error during login. (Is the database connected?)' });
    }
});

// ----- Admin Login -----
router.post('/admin/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required.' });
        }

        const [rows] = await pool.query('SELECT * FROM ADMIN WHERE username = ?', [username]);
        if (rows.length === 0) {
            return res.status(401).json({ error: 'Invalid username or password.' });
        }

        const admin = rows[0];
        const match = await bcrypt.compare(password, admin.password);
        if (!match) {
            return res.status(401).json({ error: 'Invalid username or password.' });
        }

        req.session.admin = {
            admin_id: admin.admin_id,
            username: admin.username,
            name:     admin.name
        };

        res.json({ success: true, admin: req.session.admin });
    } catch (err) {
        console.error('Admin login error:', err);
        res.status(500).json({ error: 'Server error during login.' });
    }
});

// ----- Get Current User -----
router.get('/me', (req, res) => {
    if (req.session.student) {
        return res.json({ role: 'student', user: req.session.student });
    }
    if (req.session.admin) {
        return res.json({ role: 'admin', user: req.session.admin });
    }
    res.status(401).json({ error: 'Not logged in.' });
});

// ----- Logout -----
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to logout.' });
        }
        res.json({ success: true });
    });
});

module.exports = router;
