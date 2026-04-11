// ============================================================
// Admin Panel Logic — Direct Supabase Integration
// ============================================================
let currentAdmin = null;

// ----- Admin Auth Check -----
async function initAdmin() {
    currentAdmin = checkAuth('admin');
    if (!currentAdmin) return null;

    initSidebar();

    // Set admin info
    document.querySelectorAll('.js-admin-name').forEach(el => el.textContent = currentAdmin.name || currentAdmin.username);
    document.querySelectorAll('.js-admin-avatar').forEach(el => el.textContent = getInitials(currentAdmin.name || currentAdmin.username));

    return currentAdmin;
}

// ==================== ADMIN DASHBOARD ====================
async function loadAdminDashboard() {
    try {
        // Fetch all counts in parallel
        const [students, exams, questions, results] = await Promise.all([
            supabaseClient.from('student').select('student_id', { count: 'exact', head: true }),
            supabaseClient.from('exam').select('exam_id', { count: 'exact', head: true }),
            supabaseClient.from('question').select('question_id', { count: 'exact', head: true }),
            supabaseClient.from('result').select('result_id', { count: 'exact', head: true })
        ]);

        // Fetch recent results (joined with student and exam)
        const { data: recentResults } = await supabaseClient
            .from('result')
            .select('*, student(name), exam(title)')
            .order('submitted_at', { ascending: false })
            .limit(5);

        // Calculate average score
        const { data: allResults } = await supabaseClient.from('result').select('percentage');
        const avgScore = allResults && allResults.length > 0
            ? Math.round(allResults.reduce((a, b) => a + Number(b.percentage || 0), 0) / allResults.length)
            : 0;

        renderAdminStats({
            totalStudents: students.count || 0,
            totalExams: exams.count || 0,
            totalQuestions: questions.count || 0,
            totalResults: results.count || 0,
            avgScore: avgScore
        });

        renderRecentActivity(recentResults || []);
        
        // Custom Top Performers (aggregation across results)
        // Since Supabase client doesn't support easy GROUP BY/AVG, we'll do it client-side for small datasets
        // or just show a simplified list.
        renderTopPerformers([]); // Placeholder or fetch student list

    } catch (err) {
        console.error(err);
        showToast('Failed to load dashboard', 'error');
    }
}

function renderAdminStats(stats) {
    const container = document.getElementById('adminStats');
    if (!container) return;
    container.innerHTML = `
        <div class="stat-card fade-in-up">
            <div class="stat-icon purple">👥</div>
            <div class="stat-info"><h3>${stats.totalStudents}</h3><p>Total Students</p></div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon blue">📝</div>
            <div class="stat-info"><h3>${stats.totalExams}</h3><p>Total Exams</p></div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon green">❓</div>
            <div class="stat-info"><h3>${stats.totalQuestions}</h3><p>Total Questions</p></div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon orange">📊</div>
            <div class="stat-info"><h3>${stats.totalResults}</h3><p>Exams Taken</p></div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon pink">🎯</div>
            <div class="stat-info"><h3>${stats.avgScore}%</h3><p>Average Score</p></div>
        </div>
    `;
}

function renderRecentActivity(results) {
    const container = document.getElementById('recentActivity');
    if (!container) return;
    if (results.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding:20px;">No recent activity.</p>';
        return;
    }

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead><tr><th>Student</th><th>Exam</th><th>Score</th><th>Date</th></tr></thead>
                <tbody>
                    ${results.map(r => `
                        <tr>
                            <td>${r.student?.name || 'Unknown'}</td>
                            <td>${r.exam?.title || 'Exam'}</td>
                            <td>${r.score}/${r.total_marks || '?'}</td>
                            <td class="text-muted">${formatDate(r.submitted_at)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderTopPerformers(performers) {
    const container = document.getElementById('topPerformers');
    if (!container) return;
    container.innerHTML = '<p class="text-muted" style="padding:20px;">Top performers view coming soon.</p>';
}

// ==================== EXAM MANAGEMENT ====================
async function loadAdminExams() {
    try {
        const { data: exams, error } = await supabaseClient.from('exam').select('*');
        if (error) throw error;
        renderAdminExams(exams || []);
    } catch (err) {
        showToast('Failed to load exams', 'error');
    }
}

function renderAdminExams(exams) {
    const container = document.getElementById('examsList');
    if (!container) return;

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead><tr><th>Title</th><th>Duration</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                    ${exams.map(e => `
                        <tr>
                            <td><strong>${e.title}</strong></td>
                            <td>${e.duration} min</td>
                            <td><span class="badge badge-${e.status}">${e.status}</span></td>
                            <td>
                                <div class="flex gap-1">
                                    <a href="questions.html?exam_id=${e.exam_id}" class="btn btn-sm btn-secondary">Questions</a>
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
    if (!modal) return;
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
            const { error } = await supabaseClient.from('exam').update(payload).eq('exam_id', id);
            if (error) throw error;
            showToast('Exam updated successfully!', 'success');
        } else {
            const { error } = await supabaseClient.from('exam').insert([payload]);
            if (error) throw error;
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
    if (!confirm('Are you sure? This will delete all questions and results associated with this exam.')) return;
    try {
        const { error } = await supabaseClient.from('exam').delete().eq('exam_id', id);
        if (error) throw error;
        showToast('Exam deleted.', 'success');
        loadAdminExams();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== QUESTION MANAGEMENT ====================
async function loadExamQuestions(examId) {
    try {
        const { data: questions, error } = await supabaseClient
            .from('question')
            .select('*, question_option(*)')
            .eq('exam_id', examId);
            
        if (error) throw error;
        renderQuestions(questions || [], examId);
    } catch (err) {
        showToast('Failed to load questions', 'error');
    }
}

function renderQuestions(questions, examId) {
    const container = document.getElementById('questionsList');
    if (!container) return;

    if (questions.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>No questions yet</h3></div>';
        return;
    }

    container.innerHTML = questions.map((q, i) => `
        <div class="card mb-2">
            <div class="flex-between mb-1">
                <span class="question-number">Question ${i + 1} • ${q.marks} marks</span>
                <button class="btn btn-sm btn-danger" onclick="deleteQuestion(${q.question_id}, ${examId})">Delete</button>
            </div>
            <div class="question-text mb-2">${q.question_text}</div>
            <div class="options-list">
                ${(q.question_option || []).map(opt => `
                    <div class="option-item ${opt.is_correct ? 'correct' : ''}">
                        <span class="option-text">${opt.option_text}</span>
                        ${opt.is_correct ? '<span class="text-success"> (Correct)</span>' : ''}
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function showQuestionModal(examId) {
    const modal = document.getElementById('questionModal');
    if (!modal) return;
    document.getElementById('questionExamId').value = examId;
    document.getElementById('questionText').value = '';
    document.getElementById('optionsContainer').innerHTML = [0,1,2,3].map(i => `
        <div class="option-row">
            <input type="text" class="form-input option-text" placeholder="Option ${i+1}" required>
            <label><input type="radio" name="correctIdx" value="${i}" ${i===0?'checked':''}> Correct</label>
        </div>
    `).join('');
    modal.classList.remove('hidden');
}

function closeQuestionModal() {
    document.getElementById('questionModal').classList.add('hidden');
}

async function saveQuestion(e) {
    e.preventDefault();
    const examId = document.getElementById('questionExamId').value;
    const text = document.getElementById('questionText').value;
    const marks = parseInt(document.getElementById('questionMarks').value);
    const correctIdx = parseInt(document.querySelector('input[name="correctIdx"]:checked').value);
    const optionTexts = Array.from(document.querySelectorAll('.option-text')).map(input => input.value);

    try {
        // Insert question
        const { data: qData, error: qError } = await supabaseClient
            .from('question')
            .insert([{ exam_id: examId, question_text: text, marks: marks }])
            .select();
        
        if (qError) throw qError;
        const qId = qData[0].question_id;

        // Insert options
        const optionsPayload = optionTexts.map((txt, i) => ({
            question_id: qId,
            option_text: txt,
            is_correct: i === correctIdx
        }));

        const { error: oError } = await supabaseClient.from('question_option').insert(optionsPayload);
        if (oError) throw oError;

        showToast('Question added!', 'success');
        closeQuestionModal();
        loadExamQuestions(examId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteQuestion(id, examId) {
    if (!confirm('Delete this question?')) return;
    try {
        const { error } = await supabaseClient.from('question').delete().eq('question_id', id);
        if (error) throw error;
        showToast('Question deleted.', 'success');
        loadExamQuestions(examId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== ADMIN RESULTS ====================
async function loadAdminResults() {
    try {
        const { data: results, error } = await supabaseClient
            .from('result')
            .select('*, student(name, email), exam(title)')
            .order('submitted_at', { ascending: false });

        if (error) throw error;
        renderAdminResults(results || []);
    } catch (err) {
        showToast('Failed to load results', 'error');
    }
}

function renderAdminResults(results) {
    const container = document.getElementById('adminResultsList');
    if (!container) return;

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead><tr><th>Student</th><th>Exam</th><th>Score</th><th>Date</th></tr></thead>
                <tbody>
                    ${results.map(r => `
                        <tr>
                            <td><strong>${r.student?.name || 'Unknown'}</strong><br><small>${r.student?.email || ''}</small></td>
                            <td>${r.exam?.title || 'Exam'}</td>
                            <td>${r.score}/${r.total_marks || '?'} (${r.percentage}%)</td>
                            <td class="text-muted">${formatDate(r.submitted_at)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

async function searchAdminResults() {
    const search = document.getElementById('searchAdminResults')?.value || '';
    if (!search) { loadAdminResults(); return; }
    
    // Simplistic client-side search or use ilike if possible
    // For now, let's load all and filter
    loadAdminResults(); 
}
