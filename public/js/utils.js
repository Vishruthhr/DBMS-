// ============================================================
// Shared Utilities — Supabase-based (NO Express API calls)
// ============================================================

// ----- Toast Notification System -----
function initToasts() {
    if (!document.querySelector('.toast-container')) {
        const container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
}

function showToast(message, type = 'info', duration = 4000) {
    initToasts();
    const container = document.querySelector('.toast-container');
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// ----- Auth Guard (localStorage-based) -----
function checkAuth(requiredRole = 'student') {
    if (requiredRole === 'student') {
        const studentRaw = localStorage.getItem('student');
        if (!studentRaw) {
            window.location.href = 'index.html';
            return null;
        }
        try {
            return JSON.parse(studentRaw);
        } catch {
            localStorage.removeItem('student');
            window.location.href = 'index.html';
            return null;
        }
    } else if (requiredRole === 'admin') {
        const adminRaw = localStorage.getItem('admin');
        if (!adminRaw) {
            window.location.href = '../index.html';
            return null;
        }
        try {
            return JSON.parse(adminRaw);
        } catch {
            localStorage.removeItem('admin');
            window.location.href = '../index.html';
            return null;
        }
    }
    return null;
}

// ----- Logout -----
function logout() {
    localStorage.removeItem('student');
    localStorage.removeItem('admin');
    showToast('Logged out successfully', 'info');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 500);
}

function adminLogout() {
    localStorage.removeItem('admin');
    showToast('Logged out successfully', 'info');
    setTimeout(() => {
        window.location.href = '../index.html';
    }, 500);
}

// ----- Sidebar Toggle (Mobile) -----
function initSidebar() {
    const toggle  = document.querySelector('.menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.sidebar-overlay');

    if (toggle) {
        toggle.addEventListener('click', () => {
            sidebar.classList.toggle('open');
            overlay.classList.toggle('open');
        });
    }
    if (overlay) {
        overlay.addEventListener('click', () => {
            sidebar.classList.remove('open');
            overlay.classList.remove('open');
        });
    }
}

// ----- Format Date -----
function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}

function formatDateTime(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// ----- Get Grade -----
function getGrade(percentage) {
    if (percentage >= 90) return { grade: 'A+', color: '#22c55e' };
    if (percentage >= 80) return { grade: 'A',  color: '#22c55e' };
    if (percentage >= 70) return { grade: 'B+', color: '#3b82f6' };
    if (percentage >= 60) return { grade: 'B',  color: '#3b82f6' };
    if (percentage >= 50) return { grade: 'C',  color: '#f59e0b' };
    if (percentage >= 40) return { grade: 'D',  color: '#f97316' };
    return { grade: 'F', color: '#ef4444' };
}

// ----- Get Initials -----
function getInitials(name) {
    if (!name) return '??';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
}

// ----- Simple Bar Chart (Canvas-free) -----
function renderBarChart(containerId, data, labelKey, valueKey, maxValue) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    const max = maxValue || Math.max(...data.map(d => d[valueKey]), 1);
    
    let html = '<div class="bar-chart">';
    data.forEach(item => {
        const height = (item[valueKey] / max) * 180;
        html += `
            <div class="bar-item">
                <span class="bar-value">${item[valueKey]}%</span>
                <div class="bar" style="height: ${Math.max(height, 4)}px"></div>
                <span class="bar-label" title="${item[labelKey]}">${item[labelKey].substring(0, 8)}</span>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

// ----- Debounce -----
function debounce(fn, delay) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}
