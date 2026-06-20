/**
 * Profile page — view and edit user info.
 */

async function initProfile() {
  if (!requireAuth()) return;

  const form = document.getElementById('profile-form');
  showLoader(true);

  try {
    const user = await api.auth.me();
    localStorage.setItem('user', JSON.stringify(user));

    form.elements.name.value = user.name || '';
    form.elements.email.value = user.email || '';
    document.getElementById('profile-role').textContent = user.role;
    document.getElementById('profile-id').textContent = `#${user.id}`;
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    showLoader(false);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    if (!name || !email) {
      showToast('Name and email are required', 'error');
      return;
    }

    const body = { name, email };
    if (password) {
      if (password.length < 6) {
        showToast('Password must be at least 6 characters', 'error');
        return;
      }
      body.password = password;
    }

    const btn = document.getElementById('profile-save-btn');
    setButtonLoading(btn, true);
    showLoader(true);
    try {
      const updated = await api.auth.updateProfile(body);
      localStorage.setItem('user', JSON.stringify(updated));
      showToast('Profile updated successfully');
      form.elements.password.value = '';
      renderNavbar('profile');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setButtonLoading(btn, false);
      showLoader(false);
    }
  });
}
