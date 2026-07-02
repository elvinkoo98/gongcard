import { login } from '../modules/api-client.js';
import { redirectIfLoggedIn } from '../modules/auth.js';
import { getHomePage } from '../modules/role-access.mjs';

const els = {
  loginForm: document.querySelector('#loginForm'),
  loginEmail: document.querySelector('#loginEmail'),
  loginPassword: document.querySelector('#loginPassword'),
  loginError: document.querySelector('#loginError'),
  demoAccounts: document.querySelector('#demoAccounts')
};

async function handleLogin(event) {
  event.preventDefault();
  els.loginError.textContent = '';

  try {
    const result = await login(els.loginEmail.value, els.loginPassword.value);
    window.location.replace(getHomePage(result.user.role));
  } catch (error) {
    els.loginError.textContent = error.message;
  }
}

async function init() {
  if (await redirectIfLoggedIn()) return;

  try {
    const response = await fetch('/api/health');
    const health = await response.json();
    if (health.demoMode) {
      els.demoAccounts?.classList.remove('is-hidden');
    }
  } catch {
    // keep demo accounts hidden if health check fails
  }

  els.loginForm.addEventListener('submit', handleLogin);
}

init();
