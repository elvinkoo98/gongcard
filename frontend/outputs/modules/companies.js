import { createCompany, createProject } from './api-client.js';
import { getCompany } from './data-helpers.js';
import { escapeHtml } from './ui.js';

function renderCompanyDirectory(container, companies) {
  container.innerHTML = companies.map((company) => `
    <article class="company-card">
      <h3>${escapeHtml(company.name)}</h3>
      <p>${escapeHtml(company.contact || 'No contact saved')}</p>
      <div>${(company.projects || []).map((project) => `<span class="project-chip">${escapeHtml(project.name)}</span>`).join('')}</div>
    </article>
  `).join('');
}

function renderProjectDirectory(container, companies) {
  container.innerHTML = companies.flatMap((company) => (company.projects || []).map((project) => `
    <article class="company-card">
      <h3>${escapeHtml(project.name)}</h3>
      <p>${escapeHtml(company.name)} · ${escapeHtml(project.reference || 'No reference')}</p>
    </article>
  `)).join('');
}

function fillCompanyOptions(selectEl, companies, selectedId = '') {
  selectEl.innerHTML = companies.map((company) => `<option value="${company.id}">${company.name}</option>`).join('');
  selectEl.value = getCompany({ companies }, selectedId) ? selectedId : companies[0]?.id || '';
}

function syncRecordCompanySelects({ companySelect, projectSelect, companies, selectedCompanyId = '', selectedProjectId = '' }) {
  fillCompanyOptions(companySelect, companies, selectedCompanyId || companySelect.value || companies[0]?.id || '');

  const company = getCompany({ companies }, companySelect.value);
  projectSelect.innerHTML = (company?.projects || []).map((project) => `<option value="${project.id}">${project.name}</option>`).join('');

  if (selectedProjectId && (company?.projects || []).some((project) => project.id === selectedProjectId)) {
    projectSelect.value = selectedProjectId;
  }
}

function setupCompanyForms({ companyForm, projectForm, fields, onSaved }) {
  companyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = fields.newCompanyName.value.trim();
    if (!name) return;

    try {
      await createCompany({ name, contact: fields.newCompanyContact.value.trim() });
      companyForm.reset();
      await onSaved();
    } catch (error) {
      console.error(error);
    }
  });

  projectForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = fields.newProjectName.value.trim();
    if (!name) return;

    try {
      await createProject({
        companyId: fields.projectCompanySelect.value,
        name,
        reference: fields.newProjectReference.value.trim()
      });
      projectForm.reset();
      await onSaved();
    } catch (error) {
      console.error(error);
    }
  });
}

export {
  renderCompanyDirectory,
  renderProjectDirectory,
  fillCompanyOptions,
  syncRecordCompanySelects,
  setupCompanyForms
};
