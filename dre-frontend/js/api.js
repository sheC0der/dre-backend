// ============ CONFIG ============
const API_BASE = 'http://localhost:5000/api';

// ============ TOKEN MANAGEMENT ============
const Auth = {
  getAccessToken: () => localStorage.getItem('accessToken'),
  getRefreshToken: () => localStorage.getItem('refreshToken'),
  getUser: () => {
    const u = localStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  },
  setSession: (data) => {
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    localStorage.setItem('user', JSON.stringify(data.user));
  },
  clearSession: () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
  },
  isLoggedIn: () => !!localStorage.getItem('accessToken'),
  isAdmin: () => {
    const u = Auth.getUser();
    return u && (u.role === 'admin' || u.role === 'organiser');
  },
};

// ============ API CLIENT ============
const api = {
  _request: async (method, path, body = null, retry = true) => {
    const headers = { 'Content-Type': 'application/json' };
    const token = Auth.getAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    let res = await fetch(`${API_BASE}${path}`, opts);

    // Auto-refresh on 401 token expired
    if (res.status === 401 && retry) {
      const refreshed = await api._refresh();
      if (refreshed) {
        return api._request(method, path, body, false);
      } else {
        Auth.clearSession();
        window.location.href = '/login.html';
        return;
      }
    }

    const data = await res.json();
    if (!data.success) throw { ...data.error, status: res.status };
    return data;
  },

  _refresh: async () => {
    const refreshToken = Auth.getRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('accessToken', data.data.accessToken);
        localStorage.setItem('refreshToken', data.data.refreshToken);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  get: (path) => api._request('GET', path),
  post: (path, body) => api._request('POST', path, body),
  put: (path, body) => api._request('PUT', path, body),
  patch: (path, body) => api._request('PATCH', path, body),
  delete: (path) => api._request('DELETE', path),
};

// ============ UI HELPERS ============
const UI = {
  showToast: (message, type = 'success') => {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },

  showError: (containerSelector, message) => {
    const el = document.querySelector(containerSelector);
    if (el) {
      el.innerHTML = `<div class="alert alert-error">${message}</div>`;
    }
  },

  formatDate: (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
    });
  },

  formatDateTime: (dateStr) => {
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  },

  setLoading: (btn, loading) => {
    if (loading) {
      btn.dataset.originalText = btn.textContent;
      btn.textContent = 'Loading...';
      btn.disabled = true;
    } else {
      btn.textContent = btn.dataset.originalText || 'Submit';
      btn.disabled = false;
    }
  },
};

// ============ NAV RENDERING ============
function renderNav() {
  const nav = document.getElementById('mainNav');
  if (!nav) return;

  const user = Auth.getUser();
  const isLoggedIn = Auth.isLoggedIn();

  nav.innerHTML = `
    <div class="nav-brand"><a href="index.html">🎟️ DRE Events</a></div>
    <ul class="nav-links">
      <li><a href="index.html">Events</a></li>
      ${isLoggedIn ? `<li><a href="my-signups.html">My Registrations</a></li>` : ''}
      ${Auth.isAdmin() ? `<li><a href="admin.html">Admin Dashboard</a></li>` : ''}
      ${isLoggedIn
        ? `<li class="nav-user">
            <span>👤 ${user.firstName}</span>
            <button onclick="handleLogout()" class="btn-link">Logout</button>
           </li>`
        : `<li><a href="login.html" class="btn btn-sm">Login</a></li>
           <li><a href="register.html" class="btn btn-sm btn-outline">Register</a></li>`
      }
    </ul>
  `;
}

async function handleLogout() {
  try {
    await api.post('/auth/logout', { refreshToken: Auth.getRefreshToken() });
  } catch (_) {}
  Auth.clearSession();
  window.location.href = 'index.html';
}

// Protect pages that require auth
function requireAuth(redirectTo = 'login.html') {
  if (!Auth.isLoggedIn()) {
    window.location.href = redirectTo;
    return false;
  }
  return true;
}

function requireAdmin() {
  if (!Auth.isAdmin()) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}
