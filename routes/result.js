// ============================================================
// Result Routes — View Results, Analytics
// ============================================================
const express = require('express');
const pool    = require('../config/db');
const { requireStudent } = require('../middleware/auth');
const router  = express.Router();

// ----- Get All Results for Current Student -----
router.get('/', requireStudent, async (req, res) => {
    try {
        const studentId = req.session.student.student_id;
        const { search, sort } = req.query;

        let query = `
            SELECT r.*, e.title AS exam_title, e.description AS exam_description
            FROM RESULT r
            JOIN EXAM e ON r.exam_id = e.exam_id
            WHERE r.student_id = ?
        `;
        const params = [studentId];

        // Search filter
        if (search) {
            query += ' AND e.title LIKE ?';
            params.push(`%${search}%`);
        }

        // Sorting
        if (sort === 'score_asc') {
            query += ' ORDER BY r.percentage ASC';
        } else if (sort === 'score_desc') {
            query += ' ORDER BY r.percentage DESC';
        } else if (sort === 'date_asc') {
            query += ' ORDER BY r.submitted_at ASC';
        } else {
            query += ' ORDER BY r.submitted_at DESC';
        }

        const [results] = await pool.query(query, params);
        res.json({ results });
    } catch (err) {
        console.error('Error fetching results:', err);
        res.status(500).json({ error: 'Failed to fetch results.' });
    }
});

// ----- Get Performance Analytics -----
router.get('/analytics', requireStudent, async (req, res) => {
    try {
        const studentId = req.session.student.student_id;

        // Overall stats
        const [stats] = await pool.query(`
            SELECT
                COUNT(*) AS total_exams,
                COALESCE(AVG(percentage), 0) AS avg_percentage,
                COALESCE(MAX(percentage), 0) AS best_percentage,
                COALESCE(MIN(percentage), 0) AS worst_percentage,
                COALESCE(SUM(score), 0)      AS total_score,
                COALESCE(SUM(total_marks), 0) AS total_possible
            FROM RESULT WHERE student_id = ?
        `, [studentId]);

        // Per-exam scores for chart
        const [examScores] = await pool.query(`
            SELECT e.title, r.score, r.total_marks, r.percentage, r.submitted_at
            FROM RESULT r
            JOIN EXAM e ON r.exam_id = e.exam_id
            WHERE r.student_id = ?
            ORDER BY r.submitted_at ASC
        `, [studentId]);

        // Rank among all students
        const [rankData] = await pool.query(`
            SELECT student_id,
                   AVG(percentage) AS avg_pct,
                   RANK() OVER (ORDER BY AVG(percentage) DESC) AS student_rank
            FROM RESULT
            GROUP BY student_id
        `);
        const studentRank = rankData.find(r => r.student_id === studentId);

        res.json({
            stats: stats[0],
            examScores,
            rank: studentRank ? studentRank.student_rank : null,
            totalStudents: rankData.length
        });
    } catch (err) {
        console.error('Error fetching analytics:', err);
        res.status(500).json({ error: 'Failed to fetch analytics.' });
    }
});

// ----- Get Detailed Result (with question-by-question review) -----
router.get('/:id', requireStudent, async (req, res) => {
    try {
        const resultId  = req.params.id;
        const studentId = req.session.student.student_id;

        // Get result
        const [results] = await pool.query(`
            SELECT r.*, e.title AS exam_title, e.description AS exam_description
            FROM RESULT r
            JOIN EXAM e ON r.exam_id = e.exam_id
            WHERE r.result_id = ? AND r.student_id = ?
        `, [resultId, studentId]);

        if (results.length === 0) {
            return res.status(404).json({ error: 'Result not found.' });
        }
        const result = results[0];

        // Get all answers with question text, selected option, and correct option
        const [answers] = await pool.query(`
            SELECT
                sa.question_id,
                sa.selected_option_id,
                sa.is_correct,
                q.question_text,
                q.marks,
                q.question_order,
                sel_opt.option_text AS selected_text,
                cor_opt.option_id   AS correct_option_id,
                cor_opt.option_text AS correct_text
            FROM STUDENT_ANSWER sa
            JOIN QUESTION q ON sa.question_id = q.question_id
            LEFT JOIN \`OPTION\` sel_opt ON sa.selected_option_id = sel_opt.option_id
            JOIN \`OPTION\` cor_opt ON q.question_id = cor_opt.question_id AND cor_opt.is_correct = TRUE
            WHERE sa.result_id = ?
            ORDER BY q.question_order
        `, [resultId]);

        // Get all options for each question
        for (let ans of answers) {
            const [options] = await pool.query(
                'SELECT option_id, option_text, is_correct FROM `OPTION` WHERE question_id = ?',
                [ans.question_id]
            );
            ans.options = options;
        }

        res.json({ result, answers });
    } catch (err) {
        console.error('Error fetching result detail:', err);
        res.status(500).json({ error: 'Failed to fetch result details.' });
    }
});

module.exports = router;
