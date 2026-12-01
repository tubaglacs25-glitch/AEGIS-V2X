'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const mode = document.body.dataset.authMode || 'sign-in';
  const form = document.getElementById('auth-form');
  const pwInput = document.getElementById('auth-password');
  const togglePw = document.getElementById('toggle-pw');
  const errEl = document.getElementById('auth-error');
  const submitBtn = document.getElementById('auth-submit');
  const submitText = document.getElementById('auth-submit-text');

  if (togglePw && pwInput) {
    togglePw.addEventListener('click', () => {
      const visible = pwInput.type === 'text';
      pwInput.type = visible ? 'password' : 'text';
      togglePw.setAttribute('aria-pressed', String(!visible));
      togglePw.setAttribute('aria-label', visible ? 'Show password' : 'Hide password');
    });
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.style.display = 'none';
      submitBtn.disabled = true;
      submitText.textContent = 'Please wait…';

      const endpoint = mode === 'sign-up' ? '/api/auth/sign-up' : '/api/auth/sign-in';
      const payload = {
        email: document.getElementById('auth-email').value.trim(),
        password: pwInput.value,
      };
      if (mode === 'sign-up') {
        payload.name = document.getElementById('auth-name').value.trim();
      }

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || 'Authentication failed. Check your details.';
          errEl.style.display = 'block';
        } else {
          window.location.assign('/');
        }
      } catch {
        errEl.textContent = 'Sign-in is temporarily unavailable. Please try again.';
        errEl.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
        submitText.textContent = mode === 'sign-up' ? 'Create account' : 'Sign in';
      }
    });
  }
});
