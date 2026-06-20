/**
 * Jobs listing, filters, pagination, home featured section.
 */

const JOBS_PER_PAGE = 6;
let allJobs = [];
let activeCategory = '';

const CATEGORY_KEYWORDS = {
  engineering: ['engineer', 'developer', 'software', 'frontend', 'backend', 'fullstack', 'devops', 'javascript', 'python', 'react', 'node'],
  design: ['design', 'designer', 'ui', 'ux', 'figma', 'creative'],
  product: ['product', 'pm', 'manager', 'owner'],
  marketing: ['marketing', 'growth', 'content', 'seo', 'brand'],
  sales: ['sales', 'account', 'business development', 'bd'],
  data: ['data', 'analyst', 'scientist', 'ml', 'machine learning', 'ai'],
};

function parseSalaryNumber(salaryStr) {
  if (!salaryStr) return null;
  const nums = salaryStr.replace(/[^0-9]/g, ' ').trim().split(/\s+/).map(Number).filter(Boolean);
  if (!nums.length) return null;
  return Math.max(...nums);
}

function filterJobs(jobs, { search = '', location = '', company = '', salary = '', category = '' } = {}) {
  const q = search.toLowerCase();
  return jobs.filter((j) => {
    const matchSearch =
      !q ||
      j.title?.toLowerCase().includes(q) ||
      j.company?.toLowerCase().includes(q) ||
      j.skills?.toLowerCase().includes(q) ||
      j.description?.toLowerCase().includes(q);
    const matchLoc = !location || (j.location || '').toLowerCase().includes(location.toLowerCase());
    const matchCo = !company || (j.company || '').toLowerCase().includes(company.toLowerCase());

    let matchSalary = true;
    if (salary) {
      const val = parseSalaryNumber(j.salary);
      if (salary === '0-50000') matchSalary = val !== null && val <= 50000;
      else if (salary === '50000-100000') matchSalary = val !== null && val >= 50000 && val <= 100000;
      else if (salary === '100000-150000') matchSalary = val !== null && val >= 100000 && val <= 150000;
      else if (salary === '150000+') matchSalary = val !== null && val >= 150000;
      else if (val === null) matchSalary = false;
    }

    let matchCategory = true;
    if (category && CATEGORY_KEYWORDS[category]) {
      const haystack = `${j.title} ${j.skills} ${j.description}`.toLowerCase();
      matchCategory = CATEGORY_KEYWORDS[category].some((kw) => haystack.includes(kw));
    }

    return matchSearch && matchLoc && matchCo && matchSalary && matchCategory;
  });
}

function jobCardHtml(job, options = {}) {
  const { showApply = false, showActions = false, applicantCount } = options;
  const skills = skillsToTags(job.skills);
  const initial = companyInitial(job.company);

  let actions = '';
  if (showApply) {
    actions = `<a href="job-details.html?id=${job.id}" class="btn btn-primary btn-sm">Apply</a>`;
  }
  if (showActions) {
    actions = `
      <a href="create-job.html?id=${job.id}" class="btn btn-ghost btn-sm">Edit</a>
      <a href="job-details.html?id=${job.id}&applicants=1" class="btn btn-ghost btn-sm">Applicants</a>
      <button type="button" class="btn btn-danger btn-sm" data-delete="${job.id}">Delete</button>
    `;
  }

  return `
    <article class="job-card card card-hover" data-id="${job.id}">
      <div class="job-card-logo">${escapeHtml(initial)}</div>
      <div class="job-card-header">
        <h3><a href="job-details.html?id=${job.id}">${escapeHtml(job.title)}</a></h3>
        ${job.company ? `<p class="job-company">${escapeHtml(job.company)}</p>` : ''}
      </div>
      <div class="job-meta">
        ${job.location ? `<span class="meta-chip">📍 ${escapeHtml(job.location)}</span>` : ''}
        ${job.salary ? `<span class="meta-chip">💰 ${escapeHtml(job.salary)}</span>` : ''}
      </div>
      ${skills ? `<div class="tags">${skills}</div>` : ''}
      <p class="job-excerpt">${escapeHtml((job.description || '').slice(0, 120))}${(job.description || '').length > 120 ? '…' : ''}</p>
      ${applicantCount != null ? `<p class="meta-line">${applicantCount} applicant(s)</p>` : ''}
      <div class="job-card-footer">${actions}</div>
    </article>
  `;
}

function renderPagination(total, page, onPageChange) {
  const pages = Math.ceil(total / JOBS_PER_PAGE) || 1;
  const el = document.getElementById('pagination');
  if (!el || pages <= 1) {
    if (el) el.innerHTML = '';
    return;
  }

  let html = '';
  for (let i = 1; i <= pages; i++) {
    html += `<button type="button" class="page-btn ${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`;
  }
  el.innerHTML = html;

  el.querySelectorAll('.page-btn').forEach((btn) => {
    btn.addEventListener('click', () => onPageChange(Number(btn.dataset.page)));
  });
}

function updateJobsCount(count) {
  const el = document.getElementById('jobs-count');
  if (el) el.innerHTML = `<strong>${count}</strong> job${count !== 1 ? 's' : ''} found`;
}

async function loadJobsPage() {
  const grid = document.getElementById('jobs-grid');
  const empty = document.getElementById('jobs-empty');
  if (!grid) return;

  grid.innerHTML = skeletonCardsHtml(6);

  let page = 1;

  const render = () => {
    const search = document.getElementById('search')?.value || '';
    const location = document.getElementById('filter-location')?.value || '';
    const company = document.getElementById('filter-company')?.value || '';
    const salary = document.getElementById('filter-salary')?.value || '';

    const filtered = filterJobs(allJobs, { search, location, company, salary, category: activeCategory });
    const start = (page - 1) * JOBS_PER_PAGE;
    const slice = filtered.slice(start, start + JOBS_PER_PAGE);

    grid.innerHTML = slice.map((j) => jobCardHtml(j, { showApply: true })).join('');
    empty?.classList.toggle('hidden', slice.length > 0);
    updateJobsCount(filtered.length);
    renderPagination(filtered.length, page, (p) => {
      page = p;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  showLoader(true);
  try {
    allJobs = await api.jobs.list();
    render();

    ['search', 'filter-location', 'filter-company', 'filter-salary'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => {
        page = 1;
        render();
      });
      document.getElementById(id)?.addEventListener('change', () => {
        page = 1;
        render();
      });
    });

    document.getElementById('clear-filters')?.addEventListener('click', () => {
      ['search', 'filter-location', 'filter-company'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const salaryEl = document.getElementById('filter-salary');
      if (salaryEl) salaryEl.value = '';
      activeCategory = '';
      document.querySelectorAll('.category-pill').forEach((p) => {
        p.classList.toggle('active', p.dataset.category === '');
      });
      page = 1;
      render();
    });

    document.querySelectorAll('.category-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.category-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeCategory = pill.dataset.category || '';
        page = 1;
        render();
      });
    });
  } catch (e) {
    showToast(e.message, 'error');
    grid.innerHTML = '<p class="muted">Unable to load jobs.</p>';
  } finally {
    showLoader(false);
  }
}

function companyCardHtml(name, jobCount) {
  const initial = companyInitial(name);
  return `
    <div class="company-card card card-hover">
      <div class="company-card-logo">${escapeHtml(initial)}</div>
      <h3>${escapeHtml(name)}</h3>
      <p>${jobCount} open role${jobCount !== 1 ? 's' : ''}</p>
    </div>
  `;
}

async function loadHomeFeatured() {
  const grid = document.getElementById('featured-jobs');
  const statJobs = document.getElementById('stat-jobs');
  const statCompanies = document.getElementById('stat-companies');
  const companiesGrid = document.getElementById('top-companies');

  if (grid) grid.innerHTML = skeletonCardsHtml(6);

  try {
    const jobs = await api.jobs.list();
    if (statJobs) statJobs.textContent = jobs.length;
    const companies = new Set(jobs.map((j) => j.company).filter(Boolean));
    if (statCompanies) statCompanies.textContent = companies.size;

    if (grid) {
      grid.innerHTML = jobs
        .slice(0, 6)
        .map((j) => jobCardHtml(j, { showApply: true }))
        .join('');
    }

    if (companiesGrid) {
      const companyCounts = {};
      jobs.forEach((j) => {
        if (j.company) companyCounts[j.company] = (companyCounts[j.company] || 0) + 1;
      });
      const top = Object.entries(companyCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);

      companiesGrid.innerHTML = top.length
        ? top.map(([name, count]) => companyCardHtml(name, count)).join('')
        : '<p class="muted">No companies yet.</p>';
    }
  } catch (e) {
    if (grid) grid.innerHTML = '<p class="muted">Unable to load jobs.</p>';
    showToast(e.message || 'Unable to load jobs', 'error');
  }
}

async function loadJobDetails() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (!id) {
    window.location.href = 'jobs.html';
    return;
  }

  const container = document.getElementById('job-detail');
  showLoader(true);

  try {
    const job = await api.jobs.get(id);
    const user = getUser();
    const skills = skillsToTags(job.skills);
    const initial = companyInitial(job.company);

    let applyBlock = '';
    if (isLoggedIn() && user?.role === 'candidate') {
      applyBlock = `<button type="button" class="btn btn-primary btn-lg" id="btn-apply">Apply Now</button>`;
    } else if (!isLoggedIn()) {
      applyBlock = `<a href="login.html" class="btn btn-primary btn-lg">Log in to Apply</a>`;
    } else if (user?.role === 'recruiter') {
      applyBlock = `<p class="muted" style="font-size:0.875rem">Recruiter accounts cannot apply to jobs.</p>`;
    }

    container.innerHTML = `
      <div class="detail-layout">
        <div class="detail-main">
          <div class="detail-hero card">
            <div class="job-card-logo" style="margin-bottom:1.25rem">${escapeHtml(initial)}</div>
            <h1>${escapeHtml(job.title)}</h1>
            <div class="detail-meta">
              ${job.company ? `<span class="detail-company">${escapeHtml(job.company)}</span>` : ''}
              ${job.location ? `<span class="meta-chip">📍 ${escapeHtml(job.location)}</span>` : ''}
              ${job.salary ? `<span class="meta-chip">💰 ${escapeHtml(job.salary)}</span>` : ''}
            </div>
            ${skills ? `<div class="tags">${skills}</div>` : ''}
          </div>
          <div class="detail-section card">
            <h2>Description</h2>
            <p class="detail-text">${escapeHtml(job.description).replace(/\n/g, '<br>')}</p>
          </div>
          ${
            job.requirements
              ? `<div class="detail-section card"><h2>Requirements</h2><p class="detail-text">${escapeHtml(job.requirements).replace(/\n/g, '<br>')}</p></div>`
              : ''
          }
        </div>
        <aside class="detail-sidebar">
          <div class="detail-sidebar-card card">
            ${applyBlock}
            <div class="detail-info-list">
              ${job.company ? `<div class="detail-info-item"><div class="detail-info-icon">🏢</div><div><div class="detail-info-label">Company</div><div class="detail-info-value">${escapeHtml(job.company)}</div></div></div>` : ''}
              ${job.location ? `<div class="detail-info-item"><div class="detail-info-icon">📍</div><div><div class="detail-info-label">Location</div><div class="detail-info-value">${escapeHtml(job.location)}</div></div></div>` : ''}
              ${job.salary ? `<div class="detail-info-item"><div class="detail-info-icon">💰</div><div><div class="detail-info-label">Salary</div><div class="detail-info-value">${escapeHtml(job.salary)}</div></div></div>` : ''}
            </div>
          </div>
        </aside>
      </div>
    `;

    document.getElementById('btn-apply')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-apply');
      setButtonLoading(btn, true);
      try {
        await api.applications.apply(id);
        showToast('Application submitted successfully!');
        btn.textContent = 'Applied ✓';
        btn.disabled = true;
      } catch (e) {
        showToast(e.message, 'error');
        setButtonLoading(btn, false);
      }
    });

    if (params.get('applicants') === '1' && user?.role === 'recruiter') {
      loadApplicantsList(id);
    }
  } catch (e) {
    showToast(e.message, 'error');
    container.innerHTML = '<div class="empty-state card"><p>Job not found.</p><a href="jobs.html" class="btn btn-outline">Back to jobs</a></div>';
  } finally {
    showLoader(false);
  }
}

async function loadApplicantsList(jobId) {
  const section = document.getElementById('applicants-section');
  if (!section) return;

  try {
    const applicants = await api.applications.forJob(jobId);
    section.classList.remove('hidden');
    section.innerHTML = `
      <h2>Applicants (${applicants.length})</h2>
      <div class="applicants-grid">
        ${applicants
          .map(
            (a) => `
          <div class="card applicant-card">
            <h4>${escapeHtml(a.name)}</h4>
            <p><a href="mailto:${escapeHtml(a.email)}">${escapeHtml(a.email)}</a></p>
            <p class="meta-line">Applied ${formatDate(a.created_at)}</p>
          </div>`
          )
          .join('') || '<p class="muted">No applicants yet.</p>'}
      </div>
    `;
  } catch (e) {
    showToast(e.message, 'error');
  }
}
