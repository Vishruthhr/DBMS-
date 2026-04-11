// ============================================================
// Exam Page Logic — Supabase Direct
// Timer, Questions, Submit
// ============================================================
let examData      = null;
let questions     = [];
let answers       = {};
let currentIndex  = 0;
let timeLeft      = 0;
let timerInterval = null;
let examSubmitted = false;
let currentStudent = null;

document.addEventListener('DOMContentLoaded', async () => {
    currentStudent = checkAuth('student');
    if (!currentStudent) return;

    const params = new URLSearchParams(window.location.search);
    const examId = params.get('id');
    if (!examId) {
        showToast('No exam ID provided', 'error');
        setTimeout(() => window.location.href = 'dashboard.html', 1000);
        return;
    }

    await loadExam(parseInt(examId));
    setupAntiCheat();
});

async function loadExam(examId) {
    try {
        // Fetch exam details
        const { data: examArr, error: examError } = await supabaseClient
            .from('exam')
            .select('*')
            .eq('exam_id', examId);

        if (examError) throw examError;
        if (!examArr || examArr.length === 0) {
            showToast('Exam not found', 'error');
            setTimeout(() => window.location.href = 'dashboard.html', 1500);
            return;
        }

        examData = examArr[0];

        // Check if student already attempted this exam
        const { data: existingResult } = await supabaseClient
            .from('result')
            .select('result_id')
            .eq('student_id', currentStudent.student_id)
            .eq('exam_id', examId);

        if (existingResult && existingResult.length > 0) {
            showToast('You have already attempted this exam.', 'warning');
            setTimeout(() => window.location.href = 'dashboard.html', 2000);
            return;
        }

        // Fetch questions for this exam
        const { data: questionData, error: qError } = await supabaseClient
            .from('question')
            .select('*')
            .eq('exam_id', examId);

        if (qError) throw qError;

        // Fetch options for all questions
        const questionIds = questionData.map(q => q.question_id);

        const { data: optionsData, error: oError } = await supabaseClient
            .from('question_option')
            .select('*')
            .in('question_id', questionIds);

        if (oError) throw oError;

        // Combine questions with their options
        questions = questionData.map(q => ({
            ...q,
            options: (optionsData || []).filter(o => o.question_id === q.question_id)
        }));

        if (questions.length === 0) {
            showToast('No questions found for this exam.', 'error');
            setTimeout(() => window.location.href = 'dashboard.html', 1500);
            return;
        }

        // Set exam title
        document.getElementById('examTitle').textContent = examData.title;

        // Initialize timer
        timeLeft = examData.duration * 60; // Convert minutes to seconds
        startTimer();

        // Render question navigation
        renderQuestionNav();

        // Show first question
        showQuestion(0);

    } catch (err) {
        console.error(err);
        showToast('Failed to load exam: ' + err.message, 'error');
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
        if (!btn) return;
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
            <div class="question-number">Question ${index + 1} of ${questions.length} • ${q.marks || 1} mark${(q.marks || 1) > 1 ? 's' : ''}</div>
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
        // Calculate score by checking correct answers
        let score = 0;
        let totalMarks = 0;

        for (const q of questions) {
            const marks = q.marks || 1;
            totalMarks += marks;

            const selectedOptionId = answers[q.question_id];
            if (selectedOptionId) {
                // Check if the selected option is correct
                const selectedOption = q.options.find(o => o.option_id === selectedOptionId);
                if (selectedOption && selectedOption.is_correct) {
                    score += marks;
                }
            }
        }

        const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

        // Save result to Supabase
        const { data: resultData, error: resultError } = await supabaseClient
            .from('result')
            .insert([{
                student_id: currentStudent.student_id,
                exam_id: examData.exam_id,
                score: score,
                total_marks: totalMarks,
                percentage: percentage,
                submitted_at: new Date().toISOString()
            }])
            .select();

        if (resultError) throw resultError;

        // Save individual answers to student_answer table
        const studentAnswers = Object.entries(answers).map(([questionId, optionId]) => ({
            student_id: currentStudent.student_id,
            question_id: parseInt(questionId),
            selected_option_id: optionId,
            exam_id: examData.exam_id
        }));

        if (studentAnswers.length > 0) {
            const { error: answerError } = await supabaseClient
                .from('student_answer')
                .insert(studentAnswers);

            if (answerError) {
                console.warn('Failed to save individual answers:', answerError);
            }
        }

        showToast(`Exam submitted! Score: ${score}/${totalMarks} (${percentage}%)`, 'success');

        const resultId = resultData && resultData[0] ? resultData[0].result_id : null;
        setTimeout(() => {
            if (resultId) {
                window.location.href = `result.html?id=${resultId}`;
            } else {
                window.location.href = 'dashboard.html';
            }
        }, 1500);

    } catch (err) {
        console.error(err);
        showToast('Submit failed: ' + err.message, 'error');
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
