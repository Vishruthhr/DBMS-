// ============================================================
// Admin Routes — CRUD for Exams, Questions, Results
// ============================================================
const express = require('express');
const bcrypt  = require('bcryptjs');
const pool    = require('../config/db');
const { requireAdmin } = require('../middleware/auth');
const router  = express.Router();

// ----- Dashboard Stats -----
router.get('/stats', requireAdmin, async (req, res) => {
    try {
        const [students]  = await pool.query('SELECT COUNT(*) AS count FROM STUDENT');
        const [exams]     = await pool.query('SELECT COUNT(*) AS count FROM EXAM');
        const [questions] = await pool.query('SELECT COUNT(*) AS count FROM QUESTION');
        const [results]   = await pool.query('SELECT COUNT(*) AS count FROM RESULT');
        const [avgScore]  = await pool.query('SELECT COALESCE(AVG(percentage), 0) AS avg FROM RESULT');

        // Recent results
        const [recentResults] = await pool.query(`
            SELECT r.*, s.name AS student_name, e.title AS exam_title
            FROM RESULT r
            JOIN STUDENT s ON r.student_id = s.student_id
            JOIN EXAM e ON r.exam_id = e.exam_id
            ORDER BY r.submitted_at DESC
            LIMIT 10
        `);

        // Top performers
        const [topPerformers] = await pool.query(`
            SELECT s.student_id, s.name, s.email,
                   COUNT(r.result_id) AS exams_taken,
                   COALESCE(AVG(r.percentage), 0) AS avg_percentage
            FROM STUDENT s
            LEFT JOIN RESULT r ON s.student_id = r.student_id
            GROUP BY s.student_id
            ORDER BY avg_percentage DESC
            LIMIT 5
        `);

        res.json({
            stats: {
                totalStudents:  students[0].count,
                totalExams:     exams[0].count,
                totalQuestions: questions[0].count,
                totalResults:   results[0].count,
                avgScore:       parseFloat(avgScore[0].avg).toFixed(1)
            },
            recentResults,
            topPerformers
        });
    } catch (err) {
        console.error('Admin stats error:', err);
        res.status(500).json({ error: 'Failed to fetch stats.' });
    }
});

// ==================== EXAM CRUD ====================

// List all exams
router.get('/exams', requireAdmin, async (req, res) => {
    try {
        const [exams] = await pool.query(`
            SELECT e.*, (SELECT COUNT(*) FROM QUESTION q WHERE q.exam_id = e.exam_id) AS question_count,
                   (SELECT COUNT(*) FROM RESULT r WHERE r.exam_id = e.exam_id) AS attempt_count
            FROM EXAM e ORDER BY e.created_at DESC
        `);
        res.json({ exams });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch exams.' });
    }
});

// Create exam
router.post('/exams', requireAdmin, async (req, res) => {
    try {
        const { title, description, duration, status } = req.body;
        if (!title || !duration) {
            return res.status(400).json({ error: 'Title and duration are required.' });
        }
        const [result] = await pool.query(
            'INSERT INTO EXAM (title, description, duration, status, created_by) VALUES (?, ?, ?, ?, ?)',
            [title, description || '', duration, status || 'active', req.session.admin.admin_id]
        );

        // Auto-enroll all students
        const [students] = await pool.query('SELECT student_id FROM STUDENT');
        for (const s of students) {
            await pool.query(
                'INSERT IGNORE INTO ENROLLMENT (student_id, exam_id) VALUES (?, ?)',
                [s.student_id, result.insertId]
            );
        }

        res.json({ success: true, exam_id: result.insertId });
    } catch (err) {
        console.error('Create exam error:', err);
        res.status(500).json({ error: 'Failed to create exam.' });
    }
});

// Update exam
router.put('/exams/:id', requireAdmin, async (req, res) => {
    try {
        const { title, description, duration, status } = req.body;
        await pool.query(
            'UPDATE EXAM SET title = ?, description = ?, duration = ?, status = ? WHERE exam_id = ?',
            [title, description, duration, status, req.params.id]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update exam.' });
    }
});

// Delete exam
router.delete('/exams/:id', requireAdmin, async (req, res) => {
    try {
        await pool.query('DELETE FROM EXAM WHERE exam_id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete exam.' });
    }
});

// ==================== QUESTION CRUD ====================

// Get questions for an exam
router.get('/exams/:id/questions', requireAdmin, async (req, res) => {
    try {
        const [questions] = await pool.query(
            'SELECT * FROM QUESTION WHERE exam_id = ? ORDER BY question_order',
            [req.params.id]
        );
        for (let q of questions) {
            const [options] = await pool.query(
                'SELECT * FROM `OPTION` WHERE question_id = ?',
                [q.question_id]
            );
            q.options = options;
        }
        res.json({ questions });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch questions.' });
    }
});

// Add question with options
router.post('/exams/:id/questions', requireAdmin, async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { question_text, marks, options } = req.body;
        // options = [{ text, is_correct }, ...]
        if (!question_text || !options || options.length < 2) {
            return res.status(400).json({ error: 'Question text and at least 2 options required.' });
        }

        await connection.beginTransaction();

        // Get next order number
        const [maxOrder] = await connection.query(
            'SELECT COALESCE(MAX(question_order), 0) + 1 AS next_order FROM QUESTION WHERE exam_id = ?',
            [req.params.id]
        );

        const [qResult] = await connection.query(
            'INSERT INTO QUESTION (exam_id, question_text, marks, question_order) VALUES (?, ?, ?, ?)',
            [req.params.id, question_text, marks || 1, maxOrder[0].next_order]
        );
        const questionId = qResult.insertId;

        for (const opt of options) {
            await connection.query(
                'INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES (?, ?, ?)',
                [questionId, opt.text, opt.is_correct || false]
            );
        }

        // Update exam total marks
        await connection.query(
            'UPDATE EXAM SET total_marks = (SELECT COALESCE(SUM(marks), 0) FROM QUESTION WHERE exam_id = ?) WHERE exam_id = ?',
            [req.params.id, req.params.id]
        );

        await connection.commit();
        connection.release();
        res.json({ success: true, question_id: questionId });
    } catch (err) {
        await connection.rollback();
        connection.release();
        console.error('Add question error:', err);
        res.status(500).json({ error: 'Failed to add question.' });
    }
});

// Delete question
router.delete('/questions/:id', requireAdmin, async (req, res) => {
    try {
        const [q] = await pool.query('SELECT exam_id FROM QUESTION WHERE question_id = ?', [req.params.id]);
        await pool.query('DELETE FROM QUESTION WHERE question_id = ?', [req.params.id]);

        if (q.length > 0) {
            await pool.query(
                'UPDATE EXAM SET total_marks = (SELECT COALESCE(SUM(marks), 0) FROM QUESTION WHERE exam_id = ?) WHERE exam_id = ?',
                [q[0].exam_id, q[0].exam_id]
            );
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete question.' });
    }
});

// ==================== RESULTS VIEWING ====================

// All results (admin view)
router.get('/results', requireAdmin, async (req, res) => {
    try {
        const { search, exam_id } = req.query;
        let query = `
            SELECT r.*, s.name AS student_name, s.email AS student_email, e.title AS exam_title
            FROM RESULT r
            JOIN STUDENT s ON r.student_id = s.student_id
            JOIN EXAM e ON r.exam_id = e.exam_id
        `;
        const params = [];
        const conditions = [];

        if (search) {
            conditions.push('(s.name LIKE ? OR e.title LIKE ?)');
            params.push(`%${search}%`, `%${search}%`);
        }
        if (exam_id) {
            conditions.push('r.exam_id = ?');
            params.push(exam_id);
        }
        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }
        query += ' ORDER BY r.submitted_at DESC';

        const [results] = await pool.query(query, params);
        res.json({ results });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch results.' });
    }
});

// ==================== STUDENT MANAGEMENT ====================

// List all students
router.get('/students', requireAdmin, async (req, res) => {
    try {
        const [students] = await pool.query(`
            SELECT s.student_id, s.name, s.email, s.created_at,
                   COUNT(r.result_id) AS exams_taken,
                   COALESCE(AVG(r.percentage), 0) AS avg_score
            FROM STUDENT s
            LEFT JOIN RESULT r ON s.student_id = r.student_id
            GROUP BY s.student_id
            ORDER BY s.name
        `);
        res.json({ students });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch students.' });
    }
});

module.exports = router;
