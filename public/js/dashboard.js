// ============================================================
// Student Dashboard Logic — Supabase Direct
// ============================================================

let currentStudent = null;

document.addEventListener('DOMContentLoaded', async () => {
    currentStudent = checkAuth('student');
    if (!currentStudent) return;

    initSidebar();
    setupUserInfo();
    loadDashboard();
});

function setupUserInfo() {
    const nameEls   = document.querySelectorAll('.js-user-name');
    const emailEls  = document.querySelectorAll('.js-user-email');
    const avatarEls = document.querySelectorAll('.js-user-avatar');
    const idEls     = document.querySelectorAll('.js-user-id');

    nameEls.forEach(el => el.textContent = currentStudent.name);
    emailEls.forEach(el => el.textContent = currentStudent.email);
    avatarEls.forEach(el => el.textContent = getInitials(currentStudent.name));
    idEls.forEach(el => el.textContent = `ID: ${currentStudent.student_id}`);
}

async function loadDashboard() {
    try {
        // Fetch exams from Supabase
        const { data: exams, error: examError } = await supabaseClient
            .from('exam')
            .select('*');

        if (examError) throw examError;

        // Fetch results for the current student
        const { data: results, error: resultError } = await supabaseClient
            .from('result')
            .select('*')
            .eq('student_id', currentStudent.student_id);

        if (resultError) throw resultError;

        // Fetch enrollments to check which exams student has taken
        const { data: enrollments, error: enrollError } = await supabaseClient
            .from('enrollment')
            .select('*')
            .eq('student_id', currentStudent.student_id);

        // Build analytics
        const analytics = {
            stats: {
                total_exams: results ? results.length : 0,
                avg_percentage: (results && results.length > 0)
                    ? results.reduce((a, b) => a + Number(b.percentage || 0), 0) / results.length
                    : 0
            },
            rank: null,
            examScores: results ? results.map(r => {
                // Find matching exam title
                const exam = exams ? exams.find(e => e.exam_id === r.exam_id) : null;
                return {
                    title: exam ? exam.title : 'Exam',
                    percentage: Number(r.percentage || 0)
                };
            }) : []
        };

        renderStats(exams || [], results || [], analytics);
        renderExams(exams || [], enrollments || []);
        renderRecentResults(results || [], exams || []);
        renderPerformanceChart(analytics.examScores);

    } catch (err) {
        console.error(err);
        showToast('Failed to load dashboard data', 'error');
    }
}

function renderStats(exams, results, analytics) {
    const statsContainer = document.getElementById('statsGrid');
    const stats = analytics.stats;
    const activeExams = exams.length;

    statsContainer.innerHTML = `
        <div class="stat-card fade-in-up">
            <div class="stat-icon purple">📝</div>
            <div class="stat-info">
                <h3>${activeExams}</h3>
                <p>Available Exams</p>
            </div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon blue">✅</div>
            <div class="stat-info">
                <h3>${stats.total_exams}</h3>
                <p>Exams Completed</p>
            </div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon green">📊</div>
            <div class="stat-info">
                <h3>${parseFloat(stats.avg_percentage).toFixed(1)}%</h3>
                <p>Average Score</p>
            </div>
        </div>
        <div class="stat-card fade-in-up">
            <div class="stat-icon orange">🏆</div>
            <div class="stat-info">
                <h3>${analytics.rank ? '#' + analytics.rank : 'N/A'}</h3>
                <p>Overall Rank</p>
            </div>
        </div>
    `;
}

function renderExams(exams, enrollments) {
    const container = document.getElementById('examGrid');

    if (!exams || exams.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📚</div>
                <h3>No exams available</h3>
                <p>Check back later for new exams.</p>
            </div>
        `;
        return;
    }

    // Check which exams the student is enrolled in
    const enrolledExamIds = enrollments ? enrollments.map(e => e.exam_id) : [];

    container.innerHTML = exams.map(exam => {
        const isEnrolled = enrolledExamIds.includes(exam.exam_id);
        return `
            <div class="exam-card fade-in-up" onclick="startExam(${exam.exam_id})">
                <div class="exam-card-header">
                    <h3>${exam.title}</h3>
                    <span class="badge ${isEnrolled ? 'badge-completed' : 'badge-active'}">
                        ${isEnrolled ? 'Enrolled' : 'Available'}
                    </span>
                </div>
                <p>${exam.description || 'No description available.'}</p>
                <div class="exam-meta">
                    <span class="exam-meta-item">⏱ ${exam.duration} min</span>
                    <span class="exam-meta-item">📋 ${exam.total_marks} marks</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderRecentResults(results, exams) {
    const container = document.getElementById('recentResults');

    if (!results || results.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding: 20px;">No results yet. Take an exam to see your results!</p>';
        return;
    }

    // Only show latest 5
    const recentResults = results.slice(-5).reverse();

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Exam</th>
                        <th>Score</th>
                        <th>Percentage</th>
                    </tr>
                </thead>
                <tbody>
                    ${recentResults.map(r => {
                        const exam = exams.find(e => e.exam_id === r.exam_id);
                        const pct = Number(r.percentage || 0);
                        const grade = getGrade(pct);
                        return `
                            <tr>
                                <td>${exam ? exam.title : 'Exam'}</td>
                                <td>${r.score}/${r.total_marks || (exam ? exam.total_marks : '?')}</td>
                                <td><span style="color: ${grade.color}; font-weight: 600;">${pct}%</span></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderPerformanceChart(examScores) {
    if (!examScores || examScores.length === 0) {
        document.getElementById('performanceChart').innerHTML =
            '<p class="text-muted" style="padding: 20px;">No performance data yet.</p>';
        return;
    }

    renderBarChart('performanceChart', examScores, 'title', 'percentage', 100);
}

function startExam(examId) {
    window.location.href = `exam.html?id=${examId}`;
}

function viewResult(resultId) {
    window.location.href = `result.html?id=${resultId}`;
}