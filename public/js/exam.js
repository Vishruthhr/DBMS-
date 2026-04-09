// ============================================================
// Exam Page Logic — Timer, Questions, Submit
// ============================================================
let examData     = null;
let questions    = [];
let answers      = {};
let currentIndex = 0;
let timeLeft     = 0;
let timerInterval = null;
let examSubmitted = false;

document.addEventListener('DOMContentLoaded', async () => {
    const student = await checkAuth('student');
    if (!student) return;

    const params = new URLSearchParams(window.location.search);
    const examId = params.get('id');
    if (!examId) {
        showToast('No exam ID provided', 'error');
        setTimeout(() => window.location.href = '/dashboard', 1000);
        return;
    }

    await loadExam(examId);
    setupAntiCheat();
});

async function loadExam(examId) {
    try {
        const data = await api(`/api/exams/${examId}`);
        examData  = data.exam;
        questions = data.questions;

        // Set exam title
        document.getElementById('examTitle').textContent = examData.title;

        // Initialize timer
        timeLeft = examData.duration * 60; // convert to seconds
        startTimer();

        // Render question navigation
        renderQuestionNav();

        // Show first question
        showQuestion(0);

    } catch (err) {
        showToast(err.message, 'error');
        if (err.message.includes('already attempted')) {
            setTimeout(() => window.location.href = '/dashboard', 2000);
        }
    }
}

// ----- Timer -----
function startTimer() {
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            showToast('Time is up! Submitting your exam...', 'warning');
            submitExam(true);
        }
    }, 1000);
}

function updateTimerDisplay() {
    const timerEl = document.getElementById('timer');
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

    // Warning states
    timerEl.parentElement.classList.remove('warning', 'danger');
    if (timeLeft <= 60) {
        timerEl.parentElement.classList.add('danger');
    } else if (timeLeft <= 300) {
        timerEl.parentElement.classList.add('warning');
    }
}

// ----- Question Navigation -----
function renderQuestionNav() {
    const grid = document.getElementById('questionGrid');
    grid.innerHTML = questions.map((q, i) => `
        <button class="q-btn ${i === 0 ? 'active' : ''}" 
                id="qBtn${i}" 
                onclick="showQuestion(${i})">
            ${i + 1}
        </button>
    `).join('');

    // Update count
    document.getElementById('answeredCount').textContent = '0';
    document.getElementById('totalCount').textContent = questions.length;
}

function updateQuestionNav() {
    questions.forEach((q, i) => {
        const btn = document.getElementById(`qBtn${i}`);
        btn.className = 'q-btn';
        if (i === currentIndex) btn.classList.add('active');
        if (answers[q.question_id]) btn.classList.add('answered');
    });
    document.getElementById('answeredCount').textContent = Object.keys(answers).length;
}

// ----- Show Question -----
function showQuestion(index) {
    currentIndex = index;
    const q = questions[index];

    const container = document.getElementById('questionContent');
    container.innerHTML = `
        <div class="question-card">
            <div class="question-number">Question ${index + 1} of ${questions.length} • ${q.marks} mark${q.marks > 1 ? 's' : ''}</div>
            <div class="question-text">${q.question_text}</div>
            <div class="options-list">
                ${q.options.map((opt, oi) => {
                    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
                    const isSelected = answers[q.question_id] === opt.option_id;
                    return `
                        <div class="option-item ${isSelected ? 'selected' : ''}" 
                             onclick="selectOption(${q.question_id}, ${opt.option_id}, this)">
                            <input type="radio" name="q${q.question_id}" value="${opt.option_id}" ${isSelected ? 'checked' : ''}>
                            <span class="option-label">${labels[oi]}</span>
                            <div class="option-radio"></div>
                            <span class="option-text">${opt.option_text}</span>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>

        <div class="question-nav-buttons">
            <button class="btn btn-secondary" onclick="showQuestion(${Math.max(0, index - 1)})" ${index === 0 ? 'disabled' : ''}>
                ← Previous
            </button>
            <button class="btn btn-secondary" onclick="clearAnswer(${q.question_id})">
                Clear Answer
            </button>
            ${index < questions.length - 1 ? `
                <button class="btn btn-primary" onclick="showQuestion(${index + 1})">
                    Next →
                </button>
            ` : `
                <button class="btn btn-success" onclick="confirmSubmit()">
                    Submit Exam ✓
                </button>
            `}
        </div>
    `;

    updateQuestionNav();
}

// ----- Select Option -----
function selectOption(questionId, optionId, element) {
    answers[questionId] = optionId;

    // Update UI
    const siblings = element.parentElement.querySelectorAll('.option-item');
    siblings.forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    element.querySelector('input').checked = true;

    updateQuestionNav();
}

function clearAnswer(questionId) {
    delete answers[questionId];
    showQuestion(currentIndex);
}

// ----- Submit -----
function confirmSubmit() {
    const unanswered = questions.length - Object.keys(answers).length;
    const modal = document.getElementById('submitModal');
    
    document.getElementById('submitMessage').innerHTML = `
        <p>You have answered <strong>${Object.keys(answers).length}</strong> out of <strong>${questions.length}</strong> questions.</p>
        ${unanswered > 0 ? `<p class="text-warning mt-1">⚠ ${unanswered} question${unanswered > 1 ? 's are' : ' is'} unanswered.</p>` : ''}
        <p class="mt-2">Are you sure you want to submit?</p>
    `;
    
    modal.classList.remove('hidden');
}

function closeModal() {
    document.getElementById('submitModal').classList.add('hidden');
}

async function submitExam(autoSubmit = false) {
    if (examSubmitted) return;
    examSubmitted = true;
    clearInterval(timerInterval);

    if (!autoSubmit) closeModal();

    const submitBtn = document.getElementById('submitBtn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';
    }

    try {
        const result = await api(`/api/exams/${examData.exam_id}/submit`, {
            method: 'POST',
            body: JSON.stringify({ answers })
        });

        showToast(`Exam submitted! Score: ${result.score}/${result.total_marks}`, 'success');
        setTimeout(() => {
            window.location.href = `/result?id=${result.result_id}`;
        }, 1500);
    } catch (err) {
        showToast(err.message, 'error');
        examSubmitted = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Exam';
        }
    }
}

// ----- Anti-Cheat Measures -----
function setupAntiCheat() {
    // Warn on tab switch / visibility change
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && !examSubmitted) {
            showToast('⚠ Tab switching detected! Please stay on this page.', 'warning', 5000);
        }
    });

    // Disable right-click
    document.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        showToast('Right-click is disabled during the exam.', 'warning');
    });

    // Warn on back/forward navigation
    window.addEventListener('beforeunload', (e) => {
        if (!examSubmitted) {
            e.preventDefault();
            e.returnValue = 'You have an ongoing exam. Are you sure you want to leave?';
        }
    });

    // Disable copy
    document.addEventListener('copy', (e) => {
        e.preventDefault();
        showToast('Copying is disabled during the exam.', 'warning');
    });
}
