import { requireRole, setupShell } from '../modules/auth.js';
import { createDataStore } from '../modules/data-store.js';
import { refreshPage } from '../modules/refresh.js';
import { renderUserList } from '../modules/render/users.js';
import { setupUserForms } from '../modules/features/users.js';

const store = createDataStore();

const els = {
  userForm: document.querySelector('#userForm'),
  newUserName: document.querySelector('#newUserName'),
  newUserEmail: document.querySelector('#newUserEmail'),
  newUserRole: document.querySelector('#newUserRole'),
  newUserPassword: document.querySelector('#newUserPassword'),
  userList: document.querySelector('#userList')
};

function render(state) {
  renderUserList(els.userList, state.users);
}

async function init() {
  const user = await requireRole('admin');
  if (!user) return;

  setupShell(user);
  setupUserForms({
    createForm: els.userForm,
    fields: els,
    listContainer: els.userList,
    onSaved: refreshPage
  });

  store.subscribe(render);
  await store.reload();
}

init();
