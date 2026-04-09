// ============================================================
// Student Dashboard Logic
// ============================================================
let currentStudent = null;

document.addEventListener('DOMContentLoaded', async () => {
    currentStudent = await checkAuth('student');
    if (!currentStudent) return;

    initSidebar();
    setupUserInfo();
    loadDashboard();
});

function setupUserInfo() {
    // Set user info in sidebar
    const nameEls = document.querySelectorAll('.js-user-name');
    const emailEls = document.querySelectorAll('.js-user-email');
    const avatarEls = document.querySelectorAll('.js-user-avatar');
    const idEls = document.querySelectorAll('.js-user-id');

    nameEls.forEach(el => el.textContent = currentStudent.name);
    emailEls.forEach(el => el.textContent = currentStudent.email);
    avatarEls.forEach(el => el.textContent = getInitials(currentStudent.name));
    idEls.forEach(el => el.textContent = `ID: ${currentStudent.student_id}`);
}

async function loadDashboard() {
    try {
        // Load exams and results in parallel
        const [examsData, resultsData, analyticsData] = await Promise.all([
            api('/api/exams'),
            api('/api/results'),
            api('/api/results/analytics')
        ]);

        renderStats(examsData.exams, resultsData.results, analyticsData);
        renderExams(examsData.exams);
        renderRecentResults(resultsData.results);
        renderPerformanceChart(analyticsData.examScores);
    } catch (err) {
        showToast('Failed to load dashboard data', 'error');
        console.error(err);
    }
}

function renderStats(exams, results, analytics) {
    const statsContainer = document.getElementById('statsGrid');
    const stats = analytics.stats;
    const activeExams = exams.filter(e => e.status === 'active' && e.attempts === 0).length;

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

function renderExams(exams) {
    const container = document.getElementById('examGrid');
    
    if (exams.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📚</div>
                <h3>No exams available</h3>
                <p>Check back later for new exams.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = exams.map(exam => {
        const statusClass = exam.status === 'active' ? 'badge-active' : 
                           exam.status === 'upcoming' ? 'badge-upcoming' : 'badge-inactive';
        const attempted = exam.attempts > 0;
        
        return `
            <div class="exam-card fade-in-up" onclick="${attempted ? `viewResult(${exam.exam_id})` : `startExam(${exam.exam_id}, '${exam.status}')`}">
                <div class="exam-card-header">
                    <h3>${exam.title}</h3>
                    <span class="badge ${attempted ? 'badge-completed' : statusClass}">
                        ${attempted ? 'Completed' : exam.status}
                    </span>
                </div>
                <p>${exam.description || 'No description available.'}</p>
                <div class="exam-meta">
                    <span class="exam-meta-item"><span class="icon">⏱</span> ${exam.duration} min</span>
                    <span class="exam-meta-item"><span class="icon">📋</span> ${exam.total_marks} marks</span>
                    ${attempted ? '<span class="exam-meta-item text-success"><span class="icon">✓</span> Attempted</span>' : ''}
                </div>
            </div>
        `;
    }).join('');
}

function renderRecentResults(results) {
    const container = document.getElementById('recentResults');
    
    if (results.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding: 20px;">No results yet. Take an exam to see your results here.</p>';
        return;
    }

    const recent = results.slice(0, 5);
    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Exam</th>
                        <th>Score</th>
                        <th>Percentage</th>
                        <th>Date</th>
                        <th>Grade</th>
                    </tr>
                </thead>
                <tbody>
                    ${recent.map(r => {
                        const grade = getGrade(r.percentage);
                        return `
                            <tr style="cursor:pointer" onclick="window.location.href='/result?id=${r.result_id}'">
                                <td><strong>${r.exam_title}</strong></td>
                                <td>${r.score} / ${r.total_marks}</td>
                                <td>
                                    <span style="color: ${grade.color}; font-weight: 600;">${r.percentage}%</span>
                                </td>
                                <td class="text-muted">${formatDate(r.submitted_at)}</td>
                                <td><span style="color: ${grade.color}; font-weight: 700;">${grade.grade}</span></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderPerformanceChart(examScores) {
    if (examScores.length === 0) {
        document.getElementById('performanceChart').innerHTML = 
            '<p class="text-muted" style="padding: 20px;">Take exams to see your performance chart.</p>';
        return;
    }
    renderBarChart('performanceChart', examScores, 'title', 'percentage', 100);
}

function startExam(examId, status) {
    if (status !== 'active') {
        showToast('This exam is not currently active.', 'warning');
        return;
    }
    window.location.href = `/exam?id=${examId}`;
}

function viewResult(examId) {
    // Find the result for this exam
    api('/api/results').then(data => {
        const result = data.results.find(r => r.exam_id === examId);
        if (result) {
            window.location.href = `/result?id=${result.result_id}`;
        }
    });
}
