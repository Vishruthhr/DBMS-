// ============================================================
// Result Page Logic — Supabase Direct
// Score display, answer review
// ============================================================

let currentStudent = null;

document.addEventListener('DOMContentLoaded', async () => {
    currentStudent = checkAuth('student');
    if (!currentStudent) return;

    initSidebar();

    // Set user info
    document.querySelectorAll('.js-user-name').forEach(el => el.textContent = currentStudent.name);
    document.querySelectorAll('.js-user-email').forEach(el => el.textContent = currentStudent.email);
    document.querySelectorAll('.js-user-avatar').forEach(el => el.textContent = getInitials(currentStudent.name));

    const params   = new URLSearchParams(window.location.search);
    const resultId = params.get('id');

    if (resultId) {
        loadResultDetail(parseInt(resultId));
    } else {
        loadAllResults();
    }
});

// ----- Load All Results -----
async function loadAllResults() {
    document.getElementById('resultDetail').classList.add('hidden');
    document.getElementById('resultsList').classList.remove('hidden');

    try {
        // Fetch all results for this student
        const { data: results, error: resultError } = await supabaseClient
            .from('result')
            .select('*')
            .eq('student_id', currentStudent.student_id)
            .order('submitted_at', { ascending: false });

        if (resultError) throw resultError;

        // Fetch exams to get titles
        const { data: exams, error: examError } = await supabaseClient
            .from('exam')
            .select('*');

        if (examError) throw examError;

        // Enrich results with exam titles
        const enrichedResults = (results || []).map(r => {
            const exam = exams ? exams.find(e => e.exam_id === r.exam_id) : null;
            return {
                ...r,
                exam_title: exam ? exam.title : 'Unknown Exam',
                total_marks: r.total_marks || (exam ? exam.total_marks : 0)
            };
        });

        renderResultsList(enrichedResults);
        renderResultsAnalytics(enrichedResults);

    } catch (err) {
        console.error(err);
        showToast('Failed to load results', 'error');
    }
}

function renderResultsList(results) {
    const container = document.getElementById('resultsTable');

    if (!results || results.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📊</div>
                <h3>No results yet</h3>
                <p>Complete exams to see your results here.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Exam Name</th>
                        <th>Score</th>
                        <th>Percentage</th>
                        <th>Grade</th>
                        <th>Date</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${results.map(r => {
                        const pct = Number(r.percentage || 0);
                        const grade = getGrade(pct);
                        return `
                            <tr>
                                <td><strong>${r.exam_title}</strong></td>
                                <td>${r.score} / ${r.total_marks}</td>
                                <td><span style="color: ${grade.color}; font-weight: 600;">${pct}%</span></td>
                                <td><span style="color: ${grade.color}; font-weight: 700; font-size: 1.1rem;">${grade.grade}</span></td>
                                <td class="text-muted">${r.submitted_at ? formatDateTime(r.submitted_at) : 'N/A'}</td>
                                <td><a href="result.html?id=${r.result_id}" class="btn btn-sm btn-secondary">View Details</a></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderResultsAnalytics(results) {
    const container = document.getElementById('analyticsSection');
    if (!container) return;

    if (!results || results.length === 0) {
        container.innerHTML = '';
        return;
    }

    const totalExams = results.length;
    const avgPercentage = results.reduce((a, b) => a + Number(b.percentage || 0), 0) / totalExams;
    const bestPercentage = Math.max(...results.map(r => Number(r.percentage || 0)));

    const examScores = results.map(r => ({
        title: r.exam_title,
        percentage: Number(r.percentage || 0)
    }));

    container.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon blue">📝</div>
                <div class="stat-info">
                    <h3>${totalExams}</h3>
                    <p>Exams Taken</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon green">📊</div>
                <div class="stat-info">
                    <h3>${parseFloat(avgPercentage).toFixed(1)}%</h3>
                    <p>Average Score</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon purple">⭐</div>
                <div class="stat-info">
                    <h3>${parseFloat(bestPercentage).toFixed(1)}%</h3>
                    <p>Best Score</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon orange">🏅</div>
                <div class="stat-info">
                    <h3>N/A</h3>
                    <p>Your Rank</p>
                </div>
            </div>
        </div>
        ${examScores.length > 0 ? `
            <div class="card mt-3">
                <div class="card-header"><h3 class="card-title">Performance Trend</h3></div>
                <div id="resultsChart"></div>
            </div>
        ` : ''}
    `;

    if (examScores.length > 0) {
        setTimeout(() => {
            renderBarChart('resultsChart', examScores, 'title', 'percentage', 100);
        }, 100);
    }
}

// ----- Load Result Detail -----
async function loadResultDetail(resultId) {
    document.getElementById('resultsList').classList.add('hidden');
    document.getElementById('resultDetail').classList.remove('hidden');

    try {
        // Fetch the result
        const { data: resultArr, error: resultError } = await supabaseClient
            .from('result')
            .select('*')
            .eq('result_id', resultId);

        if (resultError) throw resultError;
        if (!resultArr || resultArr.length === 0) {
            showToast('Result not found', 'error');
            return;
        }

        const result = resultArr[0];

        // Fetch exam info
        const { data: examArr } = await supabaseClient
            .from('exam')
            .select('*')
            .eq('exam_id', result.exam_id);

        const exam = examArr ? examArr[0] : null;
        result.exam_title = exam ? exam.title : 'Unknown Exam';
        result.total_marks = result.total_marks || (exam ? exam.total_marks : 0);

        // Fetch questions for this exam
        const { data: questionData } = await supabaseClient
            .from('question')
            .select('*')
            .eq('exam_id', result.exam_id);

        // Fetch all options for these questions
        const questionIds = (questionData || []).map(q => q.question_id);
        let optionsData = [];
        if (questionIds.length > 0) {
            const { data: opts } = await supabaseClient
                .from('question_option')
                .select('*')
                .in('question_id', questionIds);
            optionsData = opts || [];
        }

        // Fetch student's answers for this exam
        const { data: studentAnswers } = await supabaseClient
            .from('student_answer')
            .select('*')
            .eq('student_id', currentStudent.student_id)
            .eq('exam_id', result.exam_id);

        // Build answer review data
        const answersForReview = (questionData || []).map(q => {
            const options = optionsData.filter(o => o.question_id === q.question_id);
            const studentAns = (studentAnswers || []).find(a => a.question_id === q.question_id);
            const selectedOptionId = studentAns ? studentAns.selected_option_id : null;
            const correctOption = options.find(o => o.is_correct);
            const isCorrect = selectedOptionId && correctOption && selectedOptionId === correctOption.option_id;

            return {
                question_text: q.question_text,
                marks: q.marks || 1,
                selected_option_id: selectedOptionId,
                is_correct: isCorrect,
                options: options
            };
        });

        renderResultDetail(result, answersForReview);

    } catch (err) {
        console.error(err);
        showToast('Failed to load result details', 'error');
    }
}

function renderResultDetail(result, answers) {
    const pct = Number(result.percentage || 0);
    const grade = getGrade(pct);
    const correct = answers.filter(a => a.is_correct).length;
    const wrong = answers.filter(a => !a.is_correct && a.selected_option_id).length;
    const unanswered = answers.filter(a => !a.selected_option_id).length;

    // Summary
    document.getElementById('resultSummary').innerHTML = `
        <div class="score-card main">
            <div class="score-value" style="font-size: 3rem;">${pct}%</div>
            <div class="score-label">Overall Score</div>
        </div>
        <div class="score-card">
            <div class="score-value">${result.score}/${result.total_marks}</div>
            <div class="score-label">Marks Obtained</div>
        </div>
        <div class="score-card">
            <div class="score-value" style="color: ${grade.color}">${grade.grade}</div>
            <div class="score-label">Grade</div>
        </div>
        <div class="score-card">
            <div class="score-value text-success">${correct}</div>
            <div class="score-label">Correct</div>
        </div>
        <div class="score-card">
            <div class="score-value text-danger">${wrong}</div>
            <div class="score-label">Wrong</div>
        </div>
    `;

    // Set title
    document.getElementById('resultTitle').textContent = result.exam_title;
    document.getElementById('resultDate').textContent = result.submitted_at
        ? `Submitted on ${formatDateTime(result.submitted_at)}`
        : '';

    // Answer review
    const reviewContainer = document.getElementById('answerReview');

    if (answers.length === 0) {
        reviewContainer.innerHTML = '<p class="text-muted" style="padding: 20px;">No answer details available.</p>';
        return;
    }

    reviewContainer.innerHTML = answers.map((ans, i) => {
        const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
        return `
            <div class="question-card fade-in-up">
                <div class="question-number flex-between">
                    <span>Question ${i + 1}</span>
                    <span class="${ans.is_correct ? 'text-success' : 'text-danger'}" style="font-size: 0.9rem;">
                        ${ans.is_correct ? '✓ Correct' : (ans.selected_option_id ? '✕ Wrong' : '⊘ Not Answered')}
                    </span>
                </div>
                <div class="question-text">${ans.question_text}</div>
                <div class="options-list">
                    ${ans.options.map((opt, oi) => {
                        let cls = '';
                        if (opt.is_correct) cls = 'correct';
                        else if (opt.option_id === ans.selected_option_id && !ans.is_correct) cls = 'wrong';
                        
                        return `
                            <div class="option-item ${cls}" style="cursor: default;">
                                <span class="option-label">${labels[oi]}</span>
                                <div class="option-radio" style="${opt.is_correct ? 'border-color: var(--success);' : ''}">
                                    ${opt.is_correct ? '<span style="color: var(--success); font-weight: bold;">✓</span>' : ''}
                                    ${opt.option_id === ans.selected_option_id && !ans.is_correct ? '<span style="color: var(--danger); font-weight: bold;">✕</span>' : ''}
                                </div>
                                <span class="option-text">${opt.option_text}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }).join('');
}
