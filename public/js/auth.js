// ============================================================
// Auth Logic — Login form handling
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    const studentForm = document.getElementById('studentLoginForm');
    const adminForm   = document.getElementById('adminLoginForm');
    const tabs        = document.querySelectorAll('.login-tab');

    // Check if already logged in
    checkIfLoggedIn();

    // Tab switching
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            const target = tab.dataset.tab;
            document.getElementById('studentLogin').classList.toggle('hidden', target !== 'student');
            document.getElementById('adminLogin').classList.toggle('hidden', target !== 'admin');
        });
    });

    // Student login
    if (studentForm) {
        studentForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = studentForm.querySelector('button[type="submit"]');
            btn.disabled = true;
            btn.textContent = 'Signing in...';

            try {
                const email    = document.getElementById('studentEmail').value.trim();
                const password = document.getElementById('studentPassword').value;

                const data = await api('/api/auth/login', {
                    method: 'POST',
                    body: JSON.stringify({ email, password })
                });

                showToast('Login successful! Redirecting...', 'success');
                setTimeout(() => window.location.href = '/dashboard', 800);
            } catch (err) {
                showToast(err.message, 'error');
                btn.disabled = false;
                btn.textContent = 'Sign In';
            }
        });
    }

    // Admin login
    if (adminForm) {
        adminForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = adminForm.querySelector('button[type="submit"]');
            btn.disabled = true;
            btn.textContent = 'Signing in...';

            try {
                const username = document.getElementById('adminUsername').value.trim();
                const password = document.getElementById('adminPassword').value;

                const data = await api('/api/auth/admin/login', {
                    method: 'POST',
                    body: JSON.stringify({ username, password })
                });

                showToast('Admin login successful!', 'success');
                setTimeout(() => window.location.href = '/admin/dashboard', 800);
            } catch (err) {
                showToast(err.message, 'error');
                btn.disabled = false;
                btn.textContent = 'Sign In';
            }
        });
    }
});

async function checkIfLoggedIn() {
    try {
        const data = await api('/api/auth/me');
        if (data.role === 'student') {
            window.location.href = '/dashboard';
        } else if (data.role === 'admin') {
            window.location.href = '/admin/dashboard';
        }
    } catch (e) {
        // Not logged in, stay on login page
    }
}
