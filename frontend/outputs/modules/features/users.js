import { createUser, updateUser } from '../api-client.js';

function setupUserForms({ createForm, fields, listContainer, onSaved }) {
  createForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    try {
      await createUser({
        name: fields.newUserName.value.trim(),
        email: fields.newUserEmail.value.trim(),
        role: fields.newUserRole.value,
        password: fields.newUserPassword.value
      });
      createForm.reset();
      await onSaved();
    } catch (error) {
      console.error(error);
    }
  });

  listContainer.addEventListener('submit', async (event) => {
    const form = event.target.closest('.user-edit-form');
    if (!form) return;

    event.preventDefault();

    try {
      await updateUser(form.dataset.userId, {
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        role: form.role.value,
        active: form.active.checked,
        password: form.password.value
      });
      await onSaved();
    } catch (error) {
      console.error(error);
    }
  });
}

export { setupUserForms };
