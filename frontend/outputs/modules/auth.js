import { getSession, logout } from './api-client.js';
import { getHomePage } from './role-access.mjs';
import { clearState } from './app-state.js';

export async function requireRole(expectedRole) {
  try {
    const result = await getSession();
    if (!result.user) {
      window.location.replace('/');
      return null;
    }
    if (result.user.role !== expectedRole) {
      window.location.replace(getHomePage(result.user.role));
      return null;
    }
    return result.user;
  } catch {
    window.location.replace('/');
    return null;
  }
}

export async function redirectIfLoggedIn() {
  try {
    const result = await getSession();
    if (result.user) {
      window.location.replace(getHomePage(result.user.role));
      return true;
    }
  } catch {
    // stay on login page
  }
  return false;
}

export function setupShell(user) {
  const todayEl = document.querySelector('#todayLabel');

  if (todayEl) {
    todayEl.textContent = new Intl.DateTimeFormat('en-MY', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date());
  }

  document.body.dataset.role = user.role;

  document.querySelector('#logoutButton')?.addEventListener('click', async () => {
    try {
      await logout();
    } catch (error) {
      console.error(error);
    }
    clearState();
    window.location.replace('/');
  });
}
