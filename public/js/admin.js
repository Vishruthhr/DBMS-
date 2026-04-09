// ============================================================
// Admin Panel Logic — Dashboard, Exams, Questions, Results
// ============================================================
let currentAdmin = null;

// ----- Admin Auth Check -----
async function initAdmin() {
    currentAdmin = await checkAuth('admin');
    if (!currentAdmin) return null;

    initSidebar();

    // Set admin info
    document.querySelectorAll('.js-admin-name').forEach(el => el.textContent = currentAdmin.name);
    document.querySelectorAll('.js-admin-avatar').forEach(el => el.textContent = getInitials(currentAdmin.name));

    return currentAdmin;
}

// ==================== ADMIN DASHBOARD ====================
async function loadAdminDashboard() {
    try {
        const data = await api('/api/admin/stats');
        renderAdminStats(data.stats);
        renderRecentActivity(data.recentResults);
        renderTopPerformers(data.topPerformers);
    } catch (err) {
        showToast('Failed to load dashboard', 'error');
    }
}

function renderAdminStats(stats) {
    document.getElementById('adminStats').innerHTML = `
        <div class="stat-card fade-in-up">
            <div class="stat-icon purple">👥</div>
            <div class="stat-info">
                <h3>${stats.totalStudents}</h3>
                <p>Total Students</p>
            </div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon blue">📝</div>
            <div class="stat-info">
                <h3>${stats.totalExams}</h3>
                <p>Total Exams</p>
            </div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon green">❓</div>
            <div class="stat-info">
                <h3>${stats.totalQuestions}</h3>
                <p>Total Questions</p>
            </div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon orange">📊</div>
            <div class="stat-info">
                <h3>${stats.totalResults}</h3>
                <p>Exams Taken</p>
            </div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon pink">🎯</div>
            <div class="stat-info">
                <h3>${stats.avgScore}%</h3>
                <p>Average Score</p>
            </div>
        </div>
    `;
}

function renderRecentActivity(results) {
    const container = document.getElementById('recentActivity');
    if (results.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding:20px;">No recent activity.</p>';
        return;
    }

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead><tr>
                    <th>Student</th><th>Exam</th><th>Score</th><th>Percentage</th><th>Date</th>
                </tr></thead>
                <tbody>
                    ${results.map(r => {
                        const grade = getGrade(r.percentage);
                        return `<tr>
                            <td>${r.student_name}</td>
                            <td>${r.exam_title}</td>
                            <td>${r.score}/${r.total_marks}</td>
                            <td><span style="color:${grade.color};font-weight:600">${r.percentage}%</span></td>
                            <td class="text-muted">${formatDate(r.submitted_at)}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderTopPerformers(performers) {
    const container = document.getElementById('topPerformers');
    if (performers.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding:20px;">No data yet.</p>';
        return;
    }

    container.innerHTML = performers.map((p, i) => `
        <div class="flex-between" style="padding: 12px 0; border-bottom: 1px solid var(--border-color);">
            <div class="flex gap-2" style="align-items:center;">
                <div class="user-avatar" style="width:32px;height:32px;font-size:0.75rem;">${getInitials(p.name)}</div>
                <div>
                    <div style="font-weight:600;font-size:0.9rem;">${i === 0 ? '🥇 ' : i === 1 ? '🥈 ' : i === 2 ? '🥉 ' : ''}${p.name}</div>
                    <div class="text-muted" style="font-size:0.75rem;">${p.exams_taken} exams taken</div>
                </div>
            </div>
            <span style="font-weight:700;color:${getGrade(p.avg_percentage).color}">${parseFloat(p.avg_percentage).toFixed(1)}%</span>
        </div>
    `).join('');
}

// ==================== EXAM MANAGEMENT ====================
async function loadAdminExams() {
    try {
        const data = await api('/api/admin/exams');
        renderAdminExams(data.exams);
    } catch (err) {
        showToast('Failed to load exams', 'error');
    }
}

function renderAdminExams(exams) {
    const container = document.getElementById('examsList');

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead><tr>
                    <th>Title</th><th>Duration</th><th>Questions</th><th>Attempts</th><th>Status</th><th>Actions</th>
                </tr></thead>
                <tbody>
                    ${exams.map(e => `
                        <tr>
                            <td><strong>${e.title}</strong><br><small class="text-muted">${(e.description || '').substring(0, 60)}</small></td>
                            <td>${e.duration} min</td>
                            <td>${e.question_count}</td>
                            <td>${e.attempt_count}</td>
                            <td><span class="badge badge-${e.status}">${e.status}</span></td>
                            <td>
                                <div class="flex gap-1">
                                    <a href="/admin/questions?exam_id=${e.exam_id}" class="btn btn-sm btn-secondary">Questions</a>
                                    <button class="btn btn-sm btn-secondary" onclick="editExam(${e.exam_id}, '${e.title.replace(/'/g, "\\'")}', '${(e.description || '').replace(/'/g, "\\'")}', ${e.duration}, '${e.status}')">Edit</button>
                                    <button class="btn btn-sm btn-danger" onclick="deleteExam(${e.exam_id})">Delete</button>
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function showExamModal(exam = null) {
    const modal = document.getElementById('examModal');
    const form = document.getElementById('examForm');

    document.getElementById('examModalTitle').textContent = exam ? 'Edit Exam' : 'Create New Exam';
    document.getElementById('examId').value = exam ? exam.id : '';
    document.getElementById('examTitle').value = exam ? exam.title : '';
    document.getElementById('examDesc').value = exam ? exam.description : '';
    document.getElementById('examDuration').value = exam ? exam.duration : 30;
    document.getElementById('examStatus').value = exam ? exam.status : 'active';

    modal.classList.remove('hidden');
}

function closeExamModal() {
    document.getElementById('examModal').classList.add('hidden');
}

async function saveExam(e) {
    e.preventDefault();
    const id = document.getElementById('examId').value;
    const payload = {
        title: document.getElementById('examTitle').value,
        description: document.getElementById('examDesc').value,
        duration: parseInt(document.getElementById('examDuration').value),
        status: document.getElementById('examStatus').value
    };

    try {
        if (id) {
            await api(`/api/admin/exams/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            showToast('Exam updated successfully!', 'success');
        } else {
            await api('/api/admin/exams', { method: 'POST', body: JSON.stringify(payload) });
            showToast('Exam created successfully!', 'success');
        }
        closeExamModal();
        loadAdminExams();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function editExam(id, title, desc, duration, status) {
    showExamModal({ id, title, description: desc, duration, status });
}

async function deleteExam(id) {
    if (!confirm('Are you sure you want to delete this exam? This action cannot be undone.')) return;
    try {
        await api(`/api/admin/exams/${id}`, { method: 'DELETE' });
        showToast('Exam deleted.', 'success');
        loadAdminExams();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== QUESTION MANAGEMENT ====================
async function loadExamQuestions(examId) {
    try {
        const data = await api(`/api/admin/exams/${examId}/questions`);
        renderQuestions(data.questions, examId);
    } catch (err) {
        showToast('Failed to load questions', 'error');
    }
}

function renderQuestions(questions, examId) {
    const container = document.getElementById('questionsList');

    if (questions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">❓</div>
                <h3>No questions yet</h3>
                <p>Add your first question to this exam.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = questions.map((q, i) => `
        <div class="card mb-2 fade-in-up">
            <div class="flex-between mb-1">
                <span class="question-number">Question ${i + 1} • ${q.marks} mark${q.marks > 1 ? 's' : ''}</span>
                <button class="btn btn-sm btn-danger" onclick="deleteQuestion(${q.question_id}, ${examId})">Delete</button>
            </div>
            <div class="question-text mb-2">${q.question_text}</div>
            <div class="options-list">
                ${q.options.map((opt, oi) => {
                    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
                    return `
                        <div class="option-item ${opt.is_correct ? 'correct' : ''}" style="cursor:default; padding: 10px 16px;">
                            <span class="option-label">${labels[oi]}</span>
                            <span class="option-text">${opt.option_text}</span>
                            ${opt.is_correct ? '<span class="text-success" style="font-weight:700;">✓ Correct</span>' : ''}
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `).join('');
}

function showQuestionModal(examId) {
    const modal = document.getElementById('questionModal');
    document.getElementById('questionExamId').value = examId;
    document.getElementById('questionText').value = '';
    document.getElementById('questionMarks').value = 1;

    // Reset options to 4
    document.getElementById('optionsContainer').innerHTML = `
        ${[0,1,2,3].map(i => `
            <div class="form-group flex gap-1" style="align-items:center;">
                <input type="text" class="form-input option-input" placeholder="Option ${i + 1}" required>
                <label style="display:flex;align-items:center;gap:4px;white-space:nowrap;font-size:0.8rem;cursor:pointer;">
                    <input type="radio" name="correctOption" value="${i}" ${i === 0 ? 'checked' : ''}> Correct
                </label>
            </div>
        `).join('')}
    `;

    modal.classList.remove('hidden');
}

function closeQuestionModal() {
    document.getElementById('questionModal').classList.add('hidden');
}

async function saveQuestion(e) {
    e.preventDefault();
    const examId = document.getElementById('questionExamId').value;
    const questionText = document.getElementById('questionText').value;
    const marks = parseInt(document.getElementById('questionMarks').value);
    const correctIdx = parseInt(document.querySelector('input[name="correctOption"]:checked').value);

    const optionInputs = document.querySelectorAll('.option-input');
    const options = Array.from(optionInputs).map((input, i) => ({
        text: input.value,
        is_correct: i === correctIdx
    }));

    try {
        await api(`/api/admin/exams/${examId}/questions`, {
            method: 'POST',
            body: JSON.stringify({ question_text: questionText, marks, options })
        });
        showToast('Question added!', 'success');
        closeQuestionModal();
        loadExamQuestions(examId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteQuestion(questionId, examId) {
    if (!confirm('Delete this question?')) return;
    try {
        await api(`/api/admin/questions/${questionId}`, { method: 'DELETE' });
        showToast('Question deleted.', 'success');
        loadExamQuestions(examId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== ADMIN RESULTS ====================
async function loadAdminResults() {
    try {
        const data = await api('/api/admin/results');
        renderAdminResults(data.results);
    } catch (err) {
        showToast('Failed to load results', 'error');
    }
}

function renderAdminResults(results) {
    const container = document.getElementById('adminResultsList');

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead><tr>
                    <th>Student</th><th>Email</th><th>Exam</th><th>Score</th><th>Percentage</th><th>Date</th>
                </tr></thead>
                <tbody>
                    ${results.map(r => {
                        const grade = getGrade(r.percentage);
                        return `<tr>
                            <td><strong>${r.student_name}</strong></td>
                            <td class="text-muted">${r.student_email}</td>
                            <td>${r.exam_title}</td>
                            <td>${r.score}/${r.total_marks}</td>
                            <td><span style="color:${grade.color};font-weight:600">${r.percentage}%</span></td>
                            <td class="text-muted">${formatDate(r.submitted_at)}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

async function searchAdminResults() {
    const search = document.getElementById('searchAdminResults')?.value || '';
    try {
        const data = await api(`/api/admin/results?search=${encodeURIComponent(search)}`);
        renderAdminResults(data.results);
    } catch (err) {
        showToast('Search failed', 'error');
    }
}
