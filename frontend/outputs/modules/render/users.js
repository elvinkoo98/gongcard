import { escapeHtml } from '../ui.js';

function renderUserList(container, users = []) {
  container.innerHTML = users.map((user) => `
    <article class="company-card user-card" data-user-id="${user.id}">
      <div class="panel-heading">
        <h3>${escapeHtml(user.name)}</h3>
        <span class="review-hint">${user.active === false ? 'Inactive' : 'Active'}</span>
      </div>
      <form class="user-edit-form" data-user-id="${user.id}">
        <label>
          Name
          <input name="name" type="text" value="${escapeHtml(user.name)}" required />
        </label>
        <label>
          Email
          <input name="email" type="email" value="${escapeHtml(user.email)}" required />
        </label>
        <label>
          Role
          <select name="role">
            <option value="ceo" ${user.role === 'ceo' ? 'selected' : ''}>CEO</option>
            <option value="worker" ${user.role === 'worker' ? 'selected' : ''}>Worker</option>
            <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
          </select>
        </label>
        <label>
          Password
          <input name="password" type="password" placeholder="Leave blank to keep current password" />
        </label>
        <label class="toggle">
          <input name="active" type="checkbox" ${user.active === false ? '' : 'checked'} />
          <span>Active account</span>
        </label>
        <button class="primary-button" type="submit">Save</button>
      </form>
    </article>
  `).join('');
}

export { renderUserList };
