/**
 * Candidate & recruiter dashboards.
 */

async function initDashboard() {
  if (!requireAuth()) return;

  const user = getUser();
  if (user.role === 'candidate') {
    if (!requireRole('candidate')) return;
    document.getElementById('candidate-dashboard')?.classList.remove('hidden');
    document.getElementById('recruiter-dashboard')?.classList.add('hidden');
    await loadCandidateDashboard();
  } else {
    if (!requireRole('recruiter')) return;
    document.getElementById('recruiter-dashboard')?.classList.remove('hidden');
    document.getElementById('candidate-dashboard')?.classList.add('hidden');
    await loadRecruiterDashboard();
  }
}

async function loadCandidateDashboard() {
  showLoader(true);
  try {
    const apps = await api.applications.my();

    const total = apps.length;
    const pending = apps.filter((a) => a.status === 'pending').length;
    const accepted = apps.filter((a) => a.status === 'accepted').length;
    const rejected = apps.filter((a) => a.status === 'rejected').length;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-pending').textContent = pending;
    document.getElementById('stat-accepted').textContent = accepted;
    document.getElementById('stat-rejected').textContent = rejected;

    const countEl = document.getElementById('apps-count');
    if (countEl) countEl.textContent = `${total} role${total !== 1 ? 's' : ''}`;

    const list = document.getElementById('applications-list');
    if (!apps.length) {
      list.innerHTML = '<div class="empty-state card"><p>No applications yet.</p><a href="jobs.html" class="btn btn-primary">Browse Jobs</a></div>';
      return;
    }

    list.innerHTML = apps
      .map(
        (a) => `
      <article class="card app-card card-hover">
        <div class="app-card-top">
          <h3><a href="job-details.html?id=${a.job_id}">${escapeHtml(a.title)}</a></h3>
          <span class="status-badge status-${a.status}">${a.status}</span>
        </div>
        ${a.company ? `<p class="job-company">${escapeHtml(a.company)}</p>` : ''}
        <div class="job-meta">
          ${a.location ? `<span class="meta-chip">📍 ${escapeHtml(a.location)}</span>` : ''}
          ${a.salary ? `<span class="meta-chip">💰 ${escapeHtml(a.salary)}</span>` : ''}
        </div>
        <p class="meta-line">Applied ${formatDate(a.created_at)}</p>
      </article>`
      )
      .join('');
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    showLoader(false);
  }
}

function recruiterTableHtml(jobs) {
  if (!jobs.length) return '';
  return `
    <table class="recruiter-table">
      <thead>
        <tr>
          <th>Job Title</th>
          <th>Company</th>
          <th>Location</th>
          <th>Applicants</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${jobs
          .map(
            (j) => `
          <tr>
            <td><strong>${escapeHtml(j.title)}</strong></td>
            <td>${escapeHtml(j.company || '—')}</td>
            <td>${escapeHtml(j.location || '—')}</td>
            <td>${j.applicantCount ?? 0}</td>
            <td>
              <div class="table-actions">
                <a href="create-job.html?id=${j.id}" class="btn btn-ghost btn-sm">Edit</a>
                <a href="job-details.html?id=${j.id}&applicants=1" class="btn btn-ghost btn-sm">View</a>
              </div>
            </td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;
}

async function loadRecruiterDashboard() {
  showLoader(true);
  try {
    const [summary, allJobsList] = await Promise.all([
      api.jobs.recruiterSummary(),
      api.jobs.list(),
    ]);

    const myJobs = allJobsList.filter((j) => sameId(j.recruiter_id, getUser().id));

    document.getElementById('stat-total-jobs').textContent = summary.totalJobs;
    document.getElementById('stat-total-apps').textContent = summary.totalApplications;
    document.getElementById('stat-active-jobs').textContent = myJobs.length;

    const grid = document.getElementById('recruiter-jobs');
    const tableWrap = document.getElementById('recruiter-jobs-table');

    if (!myJobs.length) {
      if (tableWrap) tableWrap.classList.add('hidden');
      grid.innerHTML =
        '<div class="empty-state card"><p>No jobs posted yet.</p><a href="create-job.html" class="btn btn-primary">Create Job</a></div>';
      return;
    }

    const withCounts = await Promise.all(
      myJobs.map(async (job) => {
        try {
          const apps = await api.applications.forJob(job.id);
          return { ...job, applicantCount: apps.length };
        } catch {
          return { ...job, applicantCount: 0 };
        }
      })
    );

    if (tableWrap) {
      tableWrap.innerHTML = recruiterTableHtml(withCounts);
      tableWrap.classList.remove('hidden');
    }

    grid.innerHTML = withCounts
      .map((j) => jobCardHtml(j, { showActions: true, applicantCount: j.applicantCount }))
      .join('');

    grid.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this job?')) return;
        try {
          showLoader(true);
          await api.jobs.remove(btn.dataset.delete);
          showToast('Job deleted');
          await loadRecruiterDashboard();
        } catch (e) {
          showToast(e.message, 'error');
        } finally {
          showLoader(false);
        }
      });
    });
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    showLoader(false);
  }
}

async function initCreateJobForm() {
  if (!requireAuth() || !requireRole('recruiter')) return;

  const form = document.getElementById('job-form');
  const params = new URLSearchParams(window.location.search);
  const editId = params.get('id');
  const isEdit = !!editId;

  if (isEdit) {
    document.getElementById('page-title').textContent = 'Edit Job';
    const submitBtn = document.getElementById('job-submit-btn');
    if (submitBtn) submitBtn.textContent = 'Save Changes';
    showLoader(true);
    try {
      const job = await api.jobs.get(editId);
      if (!sameId(job.recruiter_id, getUser().id)) {
        showToast('Not authorized', 'error');
        window.location.href = 'dashboard.html';
        return;
      }
      form.elements.title.value = job.title || '';
      form.elements.company.value = job.company || '';
      form.elements.location.value = job.location || '';
      form.elements.salary.value = job.salary || '';
      form.elements.description.value = job.description || '';
      form.elements.requirements.value = job.requirements || '';
      form.elements.skills.value = job.skills || '';
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      showLoader(false);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      title: form.elements.title.value.trim(),
      company: form.elements.company.value.trim(),
      location: form.elements.location.value.trim(),
      salary: form.elements.salary.value.trim(),
      description: form.elements.description.value.trim(),
      requirements: form.elements.requirements.value.trim(),
      skills: form.elements.skills.value.trim(),
    };

    if (!body.title || !body.description) {
      showToast('Title and description are required', 'error');
      return;
    }

    const btn = document.getElementById('job-submit-btn');
    setButtonLoading(btn, true);
    showLoader(true);
    try {
      if (isEdit) {
        await api.jobs.update(editId, body);
        showToast('Job updated!');
      } else {
        await api.jobs.create(body);
        showToast('Job published!');
      }
      setTimeout(() => (window.location.href = 'dashboard.html'), 800);
    } catch (err) {
      showToast(err.message, 'error');
      setButtonLoading(btn, false);
    } finally {
      showLoader(false);
    }
  });
}
