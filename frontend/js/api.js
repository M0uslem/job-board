/**
 * API client — all backend requests go through here.
 */
const API_BASE = (() => {
  if (typeof window.API_BASE_URL === 'string') return window.API_BASE_URL;
  if (window.location.protocol === 'file:') return 'http://localhost:3000/api';
  const { hostname, port, origin } = window.location;
  // Vite / dev static server (e.g. 5173) → API on Express port 3000
  if (port === '5173' || (port && port !== '3000')) {
    return `http://${hostname}:3000/api`;
  }
  return `${origin}/api`;
})();

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = { ...options.headers };

  const hasBody = options.body !== undefined && options.body !== null;
  if (hasBody || (options.method && options.method !== 'GET')) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(
      'Cannot reach the server. Run "npm start" and open http://localhost:3000 (do not open HTML files directly).'
    );
  }

  const text = await res.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text || `Request failed (${res.status})` };
    }
  }

  if (res.status === 401) {
    if (token && typeof clearSession === 'function') clearSession();
    const err = new Error(data.error || 'Session expired. Please log in again.');
    err.status = 401;
    throw err;
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return data;
}

const api = {
  auth: {
    register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    me: () => request('/auth/me'),
    updateProfile: (body) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
  },
  jobs: {
    list: () => request('/jobs'),
    get: (id) => request(`/jobs/${id}`),
    create: (body) => request('/jobs', { method: 'POST', body: JSON.stringify(body) }),
    update: (id, body) => request(`/jobs/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id) => request(`/jobs/${id}`, { method: 'DELETE' }),
    recruiterSummary: () => request('/jobs/recruiter/summary'),
  },
  applications: {
    apply: (jobId) =>
      request(`/applications/${jobId}`, { method: 'POST', body: JSON.stringify({}) }),
    my: () => request('/applications/my'),
    forJob: (jobId) => request(`/applications/job/${jobId}`),
  },
};
