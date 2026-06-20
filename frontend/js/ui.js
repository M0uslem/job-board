/**
 * Shared UI — navbar, toasts, loading overlay, form helpers.
 */

async function bootNavbar(active = '') {
  renderNavbar(active);
  if (isLoggedIn()) {
    try {
      await refreshUser();
      renderNavbar(active);
    } catch {
      /* session cleared by api on 401 */
    }
  }
}

function renderNavbar(active = '') {
  const user = getUser();
  const loggedIn = isLoggedIn();

  const links = [
    { href: 'index.html', label: 'Home', id: 'home' },
    { href: 'jobs.html', label: 'Jobs', id: 'jobs' },
    { href: 'index.html#companies', label: 'Companies', id: 'companies' },
    { href: 'index.html#about', label: 'About', id: 'about' },
  ];

  if (loggedIn && user?.role === 'candidate') {
    links.push({ href: 'dashboard.html', label: 'Dashboard', id: 'dashboard' });
  }
  if (loggedIn && user?.role === 'recruiter') {
    links.push({ href: 'dashboard.html', label: 'Dashboard', id: 'dashboard' });
    links.push({ href: 'create-job.html', label: 'Post Job', id: 'create' });
  }

  const navLinks = links
    .map(
      (l) =>
        `<a href="${l.href}" class="nav-link ${active === l.id ? 'active' : ''}">${l.label}</a>`
    )
    .join('');

  const authBlock = loggedIn
    ? `
    <a href="profile.html" class="nav-user">
      <span class="badge badge-${user.role}">${user.role}</span>
      <span>${escapeHtml(user.name || 'Profile')}</span>
    </a>
    <button type="button" class="btn btn-ghost btn-sm" id="btn-logout">Logout</button>
  `
    : `
    <a href="login.html" class="btn btn-ghost btn-sm">Login</a>
    <a href="register.html" class="btn btn-primary btn-sm">Register</a>
  `;

  const el = document.getElementById('navbar');
  if (!el) return;

  el.innerHTML = `
    <div class="container nav-inner">
      <a href="index.html" class="logo">
        <span class="logo-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg></span>
        Job<span>Board</span>
      </a>
      <nav class="nav-links">${navLinks}</nav>
      <div class="nav-actions">${authBlock}</div>
      <button class="nav-toggle" id="nav-toggle" aria-label="Menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
    </div>
  `;

  document.getElementById('btn-logout')?.addEventListener('click', logout);
  document.getElementById('nav-toggle')?.addEventListener('click', () => {
    document.querySelector('.nav-links')?.classList.toggle('open');
  });
}

function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function showLoader(show = true) {
  let loader = document.getElementById('global-loader');
  if (!loader) {
    loader = document.createElement('div');
    loader.id = 'global-loader';
    loader.innerHTML = '<div class="spinner"></div>';
    document.body.appendChild(loader);
  }
  loader.classList.toggle('visible', show);
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function skillsToTags(skills) {
  if (!skills) return '';
  return skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<span class="tag">${escapeHtml(s)}</span>`)
    .join('');
}

function companyInitial(company) {
  return (company || 'J').charAt(0).toUpperCase();
}

function initPasswordToggle(inputId, toggleId) {
  const input = document.getElementById(inputId);
  const toggle = document.getElementById(toggleId);
  if (!input || !toggle) return;

  toggle.addEventListener('click', () => {
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    toggle.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
    toggle.innerHTML = isPassword
      ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  });
}

function setFieldError(fieldId, message) {
  const input = document.getElementById(fieldId);
  const error = document.getElementById(`${fieldId}-error`);
  if (input) input.classList.add('error');
  if (error) {
    error.textContent = message;
    error.classList.remove('hidden');
  }
}

function clearFieldError(fieldId) {
  const input = document.getElementById(fieldId);
  const error = document.getElementById(`${fieldId}-error`);
  if (input) input.classList.remove('error');
  if (error) {
    error.textContent = '';
    error.classList.add('hidden');
  }
}

function setButtonLoading(btn, loading) {
  if (!btn) return;
  if (loading) {
    btn.dataset.originalText = btn.textContent;
    btn.classList.add('loading');
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner"></span> Loading…';
  } else {
    btn.classList.remove('loading');
    btn.disabled = false;
    btn.textContent = btn.dataset.originalText || btn.textContent;
  }
}

function skeletonCardsHtml(count = 6) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-card">
      <div class="skeleton skeleton-logo"></div>
      <div class="skeleton skeleton-title"></div>
      <div class="skeleton skeleton-sub"></div>
      <div class="skeleton skeleton-tags"></div>
      <div class="skeleton skeleton-text"></div>
      <div class="skeleton skeleton-btn"></div>
    </div>
  `).join('');
}
