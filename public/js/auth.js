// ============================================================
// Auth Logic — Supabase Direct (Login / Signup / Admin)
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    const studentLoginForm  = document.getElementById('studentLoginForm');
    const studentSignupForm = document.getElementById('studentSignupForm');
    const adminForm         = document.getElementById('adminLoginForm');
    const tabs              = document.querySelectorAll('.login-tab');

    // Check if already logged in
    checkIfLoggedIn();

    // =============================
    // Tab Switch (Student / Admin)
    // =============================
    if (tabs) {
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                const target = tab.dataset.tab;

                // Show/hide sections
                const studentLogin  = document.getElementById('studentLogin');
                const studentSignup = document.getElementById('studentSignup');
                const adminLogin    = document.getElementById('adminLogin');

                if (target === 'student') {
                    if (studentLogin)  studentLogin.classList.remove('hidden');
                    if (studentSignup) studentSignup.classList.add('hidden');
                    if (adminLogin)    adminLogin.classList.add('hidden');
                } else {
                    if (studentLogin)  studentLogin.classList.add('hidden');
                    if (studentSignup) studentSignup.classList.add('hidden');
                    if (adminLogin)    adminLogin.classList.remove('hidden');
                }
            });
        });
    }

    // =============================
    // Toggle Login ↔ Signup
    // =============================
    const showSignupLink = document.getElementById('showSignupLink');
    const showLoginLink  = document.getElementById('showLoginLink');

    if (showSignupLink) {
        showSignupLink.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('studentLogin').classList.add('hidden');
            document.getElementById('studentSignup').classList.remove('hidden');
        });
    }
    if (showLoginLink) {
        showLoginLink.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('studentSignup').classList.add('hidden');
            document.getElementById('studentLogin').classList.remove('hidden');
        });
    }

    // =============================
    // Password Strength Indicator
    // =============================
    const signupPasswordInput = document.getElementById('signupPassword');
    if (signupPasswordInput) {
        signupPasswordInput.addEventListener('input', () => {
            const val = signupPasswordInput.value;
            const bar = document.getElementById('passwordStrengthBar');
            if (!bar) return;

            let strength = 0;
            if (val.length >= 4)  strength += 25;
            if (val.length >= 6)  strength += 25;
            if (/[A-Z]/.test(val)) strength += 25;
            if (/[0-9]/.test(val)) strength += 25;

            bar.style.width = strength + '%';
            if (strength <= 25)      bar.style.background = '#ef4444';
            else if (strength <= 50) bar.style.background = '#f59e0b';
            else if (strength <= 75) bar.style.background = '#3b82f6';
            else                     bar.style.background = '#22c55e';
        });
    }


    // =============================
    // STUDENT LOGIN
    // =============================
    if (studentLoginForm) {
        studentLoginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const msgEl = document.getElementById('studentLoginMsg');
            const btn   = document.getElementById('studentLoginBtn');

            btn.disabled    = true;
            btn.textContent = 'Signing in...';
            hideMsg(msgEl);

            const email    = document.getElementById('studentEmail').value.trim();
            const password = document.getElementById('studentPassword').value;

            try {
                const { data, error } = await supabaseClient
                    .from('student')
                    .select('*')
                    .eq('email', email);

                if (error) throw new Error(error.message);

                if (!data || data.length === 0) {
                    showMsg(msgEl, 'No account found with this email.', 'error');
                    resetBtn(btn, 'Sign In →');
                    return;
                }

                const student = data[0];

                if (student.password !== password) {
                    showMsg(msgEl, 'Incorrect password. Please try again.', 'error');
                    resetBtn(btn, 'Sign In →');
                    return;
                }

                // Save to localStorage
                localStorage.setItem('student', JSON.stringify(student));

                showToast('Login successful! Redirecting...', 'success');

                setTimeout(() => {
                    window.location.href = 'dashboard.html';
                }, 600);

            } catch (err) {
                console.error(err);
                showMsg(msgEl, 'Login failed: ' + err.message, 'error');
                resetBtn(btn, 'Sign In →');
            }
        });
    }

    // =============================
    // STUDENT SIGNUP
    // =============================
    if (studentSignupForm) {
        studentSignupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const msgEl = document.getElementById('studentSignupMsg');
            const btn   = document.getElementById('studentSignupBtn');

            btn.disabled    = true;
            btn.textContent = 'Creating account...';
            hideMsg(msgEl);

            const name            = document.getElementById('signupName').value.trim();
            const email           = document.getElementById('signupEmail').value.trim();
            const password        = document.getElementById('signupPassword').value;
            const confirmPassword = document.getElementById('signupConfirmPassword').value;

            // Validation
            if (password.length < 4) {
                showMsg(msgEl, 'Password must be at least 4 characters.', 'error');
                resetBtn(btn, 'Create Account ✨');
                return;
            }

            if (password !== confirmPassword) {
                showMsg(msgEl, 'Passwords do not match.', 'error');
                resetBtn(btn, 'Create Account ✨');
                return;
            }

            try {
                // Check if email already exists
                const { data: existing, error: checkError } = await supabaseClient
                    .from('student')
                    .select('student_id')
                    .eq('email', email);

                if (checkError) throw new Error(checkError.message);

                if (existing && existing.length > 0) {
                    showMsg(msgEl, 'An account with this email already exists.', 'error');
                    resetBtn(btn, 'Create Account ✨');
                    return;
                }

                // Get the next student_id
                const { data: allStudents, error: countError } = await supabaseClient
                    .from('student')
                    .select('student_id')
                    .order('student_id', { ascending: false })
                    .limit(1);

                if (countError) throw new Error(countError.message);

                const nextId = (allStudents && allStudents.length > 0)
                    ? allStudents[0].student_id + 1
                    : 1;

                // Insert new student
                const { data: newStudent, error: insertError } = await supabaseClient
                    .from('student')
                    .insert([{
                        student_id: nextId,
                        name: name,
                        email: email,
                        password: password
                    }])
                    .select();

                if (insertError) throw new Error(insertError.message);

                showMsg(msgEl, 'Account created successfully! Redirecting...', 'success');
                showToast('Welcome to ExamPortal! 🎉', 'success');

                // Auto login
                const student = newStudent[0];
                localStorage.setItem('student', JSON.stringify(student));

                setTimeout(() => {
                    window.location.href = 'dashboard.html';
                }, 1000);

            } catch (err) {
                console.error(err);
                showMsg(msgEl, 'Signup failed: ' + err.message, 'error');
                resetBtn(btn, 'Create Account ✨');
            }
        });
    }

    // =============================
    // ADMIN LOGIN
    // =============================
    if (adminForm) {
        adminForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const msgEl = document.getElementById('adminLoginMsg');
            const btn   = document.getElementById('adminLoginBtn');

            btn.disabled    = true;
            btn.textContent = 'Signing in...';
            hideMsg(msgEl);

            const username = document.getElementById('adminUsername').value.trim();
            const password = document.getElementById('adminPassword').value;

            try {
                const { data, error } = await supabaseClient
                    .from('admin')
                    .select('*')
                    .eq('username', username);

                if (error) throw new Error(error.message);

                if (!data || data.length === 0) {
                    showMsg(msgEl, 'Invalid admin username.', 'error');
                    resetBtn(btn, 'Admin Sign In →');
                    return;
                }

                const admin = data[0];

                if (admin.password !== password) {
                    showMsg(msgEl, 'Incorrect admin password.', 'error');
                    resetBtn(btn, 'Admin Sign In →');
                    return;
                }

                localStorage.setItem('admin', JSON.stringify(admin));

                showToast('Admin login successful!', 'success');

                setTimeout(() => {
                    window.location.href = 'admin/dashboard.html';
                }, 600);

            } catch (err) {
                console.error(err);
                showMsg(msgEl, 'Admin login failed: ' + err.message, 'error');
                resetBtn(btn, 'Admin Sign In →');
            }
        });
    }
});


// ============================================================
// Helpers
// ============================================================

function checkIfLoggedIn() {
    const student = localStorage.getItem('student');
    const admin   = localStorage.getItem('admin');

    if (student) {
        window.location.href = 'dashboard.html';
        return;
    }

    if (admin) {
        window.location.href = 'admin/dashboard.html';
        return;
    }
}

function showMsg(el, message, type) {
    if (!el) return;
    el.textContent = message;
    el.className   = 'form-message ' + type;
    el.style.display = 'block';
}

function hideMsg(el) {
    if (!el) return;
    el.style.display = 'none';
    el.className     = 'form-message';
    el.textContent   = '';
}

function resetBtn(btn, text) {
    if (!btn) return;
    btn.disabled    = false;
    btn.textContent = text;
}