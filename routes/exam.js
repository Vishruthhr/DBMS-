// ============================================================
// Exam Routes — List, Start, Submit
// ============================================================
const express = require('express');
const pool    = require('../config/db');
const { requireStudent } = require('../middleware/auth');
const router  = express.Router();

// ----- List Available Exams for Student -----
router.get('/', requireStudent, async (req, res) => {
    try {
        const studentId = req.session.student.student_id;

        // Get exams the student is enrolled in, with completion status
        const [exams] = await pool.query(`
            SELECT e.*, en.enrolled_at,
                   (SELECT COUNT(*) FROM RESULT r WHERE r.exam_id = e.exam_id AND r.student_id = ?) AS attempts
            FROM EXAM e
            JOIN ENROLLMENT en ON e.exam_id = en.exam_id
            WHERE en.student_id = ?
            ORDER BY e.status ASC, e.created_at DESC
        `, [studentId, studentId]);

        res.json({ exams });
    } catch (err) {
        console.error('Error fetching exams:', err);
        res.status(500).json({ error: 'Failed to fetch exams.' });
    }
});

// ----- Get Exam Details with Questions -----
router.get('/:id', requireStudent, async (req, res) => {
    try {
        const examId    = req.params.id;
        const studentId = req.session.student.student_id;

        // Verify enrollment
        const [enrollment] = await pool.query(
            'SELECT * FROM ENROLLMENT WHERE student_id = ? AND exam_id = ?',
            [studentId, examId]
        );
        if (enrollment.length === 0) {
            return res.status(403).json({ error: 'You are not enrolled in this exam.' });
        }

        // Check if already attempted
        const [existing] = await pool.query(
            'SELECT * FROM RESULT WHERE student_id = ? AND exam_id = ?',
            [studentId, examId]
        );
        if (existing.length > 0) {
            return res.status(400).json({ error: 'You have already attempted this exam.', result_id: existing[0].result_id });
        }

        // Get exam info
        const [exams] = await pool.query('SELECT * FROM EXAM WHERE exam_id = ?', [examId]);
        if (exams.length === 0) {
            return res.status(404).json({ error: 'Exam not found.' });
        }
        const exam = exams[0];

        if (exam.status !== 'active') {
            return res.status(400).json({ error: 'This exam is not currently active.' });
        }

        // Get questions with options (don't send is_correct to client!)
        const [questions] = await pool.query(
            'SELECT question_id, question_text, marks, question_order FROM QUESTION WHERE exam_id = ? ORDER BY question_order',
            [examId]
        );

        for (let q of questions) {
            const [options] = await pool.query(
                'SELECT option_id, option_text FROM `OPTION` WHERE question_id = ?',
                [q.question_id]
            );
            q.options = options;
        }

        res.json({ exam, questions });
    } catch (err) {
        console.error('Error fetching exam:', err);
        res.status(500).json({ error: 'Failed to fetch exam details.' });
    }
});

// ----- Submit Exam Answers -----
router.post('/:id/submit', requireStudent, async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const examId    = req.params.id;
        const studentId = req.session.student.student_id;
        const { answers } = req.body; // { question_id: selected_option_id, ... }

        if (!answers || typeof answers !== 'object') {
            return res.status(400).json({ error: 'Answers are required.' });
        }

        // Check if already attempted
        const [existing] = await connection.query(
            'SELECT * FROM RESULT WHERE student_id = ? AND exam_id = ?',
            [studentId, examId]
        );
        if (existing.length > 0) {
            connection.release();
            return res.status(400).json({ error: 'You have already submitted this exam.' });
        }

        // Get all questions and correct options for this exam
        const [questions] = await connection.query(
            'SELECT q.question_id, q.marks, o.option_id AS correct_option_id FROM QUESTION q JOIN `OPTION` o ON q.question_id = o.question_id WHERE q.exam_id = ? AND o.is_correct = TRUE',
            [examId]
        );

        // Get exam total marks
        const [examData] = await connection.query('SELECT total_marks FROM EXAM WHERE exam_id = ?', [examId]);
        const totalMarks = examData[0].total_marks;

        // Calculate score
        let score = 0;
        const answerDetails = [];

        for (const q of questions) {
            const selectedOption = answers[q.question_id] ? parseInt(answers[q.question_id]) : null;
            const isCorrect = selectedOption === q.correct_option_id;
            if (isCorrect) score += q.marks;

            answerDetails.push({
                question_id: q.question_id,
                selected_option_id: selectedOption,
                is_correct: isCorrect
            });
        }

        const percentage = totalMarks > 0 ? ((score / totalMarks) * 100).toFixed(2) : 0;

        // Begin transaction
        await connection.beginTransaction();

        // Insert result
        const [resultInsert] = await connection.query(
            'INSERT INTO RESULT (student_id, exam_id, score, total_marks, percentage) VALUES (?, ?, ?, ?, ?)',
            [studentId, examId, score, totalMarks, percentage]
        );
        const resultId = resultInsert.insertId;

        // Insert individual answers
        for (const ans of answerDetails) {
            await connection.query(
                'INSERT INTO STUDENT_ANSWER (result_id, question_id, selected_option_id, is_correct) VALUES (?, ?, ?, ?)',
                [resultId, ans.question_id, ans.selected_option_id, ans.is_correct]
            );
        }

        await connection.commit();
        connection.release();

        res.json({
            success: true,
            result_id: resultId,
            score,
            total_marks: totalMarks,
            percentage: parseFloat(percentage)
        });
    } catch (err) {
        await connection.rollback();
        connection.release();
        console.error('Error submitting exam:', err);
        res.status(500).json({ error: 'Failed to submit exam.' });
    }
});

module.exports = router;
