/**
 * Authentication helpers — JWT storage, guards, session user.
 */

function parseToken(token) {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  const raw = localStorage.getItem('user');
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const payload = parseToken(getToken());
  return payload ? { id: payload.id, role: payload.role } : null;
}

/** Compare user/job IDs (JWT number vs MySQL number|string) */
function sameId(a, b) {
  return Number(a) === Number(b);
}

function setSession(token, user) {
  localStorage.setItem('token', token);
  if (user) localStorage.setItem('user', JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

function isLoggedIn() {
  return !!getToken() && !!parseToken(getToken());
}

function logout() {
  clearSession();
  window.location.href = 'login.html';
}

/** Redirect guests away from protected pages */
function requireAuth(redirectTo = 'login.html') {
  if (!isLoggedIn()) {
    window.location.href = redirectTo;
    return false;
  }
  return true;
}

/** Validate token with backend, refresh user, then allow access */
async function requireAuthAsync(redirectTo = 'login.html') {
  if (!isLoggedIn()) {
    window.location.href = redirectTo;
    return false;
  }
  try {
    await refreshUser();
    return true;
  } catch {
    clearSession();
    window.location.href = redirectTo;
    return false;
  }
}

/** Redirect if wrong role */
function requireRole(role, redirectTo = 'index.html') {
  const user = getUser();
  if (!user || user.role !== role) {
    window.location.href = redirectTo;
    return false;
  }
  return true;
}

async function requireRoleAsync(role, redirectTo = 'index.html') {
  if (!(await requireAuthAsync('login.html'))) return false;
  return requireRole(role, redirectTo);
}

/** Load full profile from API into localStorage */
async function refreshUser() {
  const profile = await api.auth.me();
  localStorage.setItem('user', JSON.stringify(profile));
  return profile;
}

/** Call on app load to sync session */
async function initAuth() {
  if (!isLoggedIn()) return;
  try {
    await refreshUser();
  } catch {
    clearSession();
  }
}
