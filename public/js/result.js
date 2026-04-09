// ============================================================
// Result Page Logic — Score display, answer review
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    const student = await checkAuth('student');
    if (!student) return;

    initSidebar();

    // Set user info
    document.querySelectorAll('.js-user-name').forEach(el => el.textContent = student.name);
    document.querySelectorAll('.js-user-email').forEach(el => el.textContent = student.email);
    document.querySelectorAll('.js-user-avatar').forEach(el => el.textContent = getInitials(student.name));

    const params   = new URLSearchParams(window.location.search);
    const resultId = params.get('id');

    if (resultId) {
        loadResultDetail(resultId);
    } else {
        loadAllResults();
    }
});

// ----- Load All Results -----
async function loadAllResults() {
    document.getElementById('resultDetail').classList.add('hidden');
    document.getElementById('resultsList').classList.remove('hidden');

    try {
        const data = await api('/api/results');
        renderResultsList(data.results);
        
        // Load analytics
        const analytics = await api('/api/results/analytics');
        renderResultsAnalytics(analytics);
    } catch (err) {
        showToast('Failed to load results', 'error');
    }
}

function renderResultsList(results) {
    const container = document.getElementById('resultsTable');

    if (results.length === 0) {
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
                        const grade = getGrade(r.percentage);
                        return `
                            <tr>
                                <td><strong>${r.exam_title}</strong></td>
                                <td>${r.score} / ${r.total_marks}</td>
                                <td><span style="color: ${grade.color}; font-weight: 600;">${r.percentage}%</span></td>
                                <td><span style="color: ${grade.color}; font-weight: 700; font-size: 1.1rem;">${grade.grade}</span></td>
                                <td class="text-muted">${formatDateTime(r.submitted_at)}</td>
                                <td><a href="/result?id=${r.result_id}" class="btn btn-sm btn-secondary">View Details</a></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderResultsAnalytics(analytics) {
    const container = document.getElementById('analyticsSection');
    if (!container) return;

    const stats = analytics.stats;
    container.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon blue">📝</div>
                <div class="stat-info">
                    <h3>${stats.total_exams}</h3>
                    <p>Exams Taken</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon green">📊</div>
                <div class="stat-info">
                    <h3>${parseFloat(stats.avg_percentage).toFixed(1)}%</h3>
                    <p>Average Score</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon purple">⭐</div>
                <div class="stat-info">
                    <h3>${parseFloat(stats.best_percentage).toFixed(1)}%</h3>
                    <p>Best Score</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon orange">🏅</div>
                <div class="stat-info">
                    <h3>${analytics.rank ? '#' + analytics.rank + ' / ' + analytics.totalStudents : 'N/A'}</h3>
                    <p>Your Rank</p>
                </div>
            </div>
        </div>
        ${analytics.examScores.length > 0 ? `
            <div class="card mt-3">
                <div class="card-header"><h3 class="card-title">Performance Trend</h3></div>
                <div id="resultsChart"></div>
            </div>
        ` : ''}
    `;

    if (analytics.examScores.length > 0) {
        setTimeout(() => {
            renderBarChart('resultsChart', analytics.examScores, 'title', 'percentage', 100);
        }, 100);
    }
}

// ----- Load Result Detail -----
async function loadResultDetail(resultId) {
    document.getElementById('resultsList').classList.add('hidden');
    document.getElementById('resultDetail').classList.remove('hidden');

    try {
        const data = await api(`/api/results/${resultId}`);
        renderResultDetail(data.result, data.answers);
    } catch (err) {
        showToast('Failed to load result details', 'error');
    }
}

function renderResultDetail(result, answers) {
    const grade = getGrade(result.percentage);
    const correct = answers.filter(a => a.is_correct).length;
    const wrong = answers.filter(a => !a.is_correct && a.selected_option_id).length;
    const unanswered = answers.filter(a => !a.selected_option_id).length;

    // Summary
    document.getElementById('resultSummary').innerHTML = `
        <div class="score-card main">
            <div class="score-value" style="font-size: 3rem;">${result.percentage}%</div>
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
    document.getElementById('resultDate').textContent = `Submitted on ${formatDateTime(result.submitted_at)}`;

    // Answer review
    const reviewContainer = document.getElementById('answerReview');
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

// Search and filter
function setupSearch() {
    const searchInput = document.getElementById('searchResults');
    const sortSelect = document.getElementById('sortResults');

    if (searchInput) {
        searchInput.addEventListener('input', debounce(filterResults, 300));
    }
    if (sortSelect) {
        sortSelect.addEventListener('change', filterResults);
    }
}

async function filterResults() {
    const search = document.getElementById('searchResults')?.value || '';
    const sort = document.getElementById('sortResults')?.value || '';

    try {
        const data = await api(`/api/results?search=${encodeURIComponent(search)}&sort=${sort}`);
        renderResultsList(data.results);
    } catch (err) {
        showToast('Failed to filter results', 'error');
    }
}
