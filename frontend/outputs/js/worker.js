import { requireRole, setupShell } from '../modules/auth.js';
import { createDataStore } from '../modules/data-store.js';
import { refreshPage } from '../modules/refresh.js';
import { setupSectionNav } from '../modules/section-nav.js';
import {
  renderCompanyDirectory,
  renderProjectDirectory,
  fillCompanyOptions,
  syncRecordCompanySelects,
  setupCompanyForms
} from '../modules/companies.js';
import { setupSignaturePad } from '../modules/signature.js';
import { renderRecordList, createRecordFormController } from '../modules/render/records.js';

const store = createDataStore();

const els = {
  recordForm: document.querySelector('#recordForm'),
  recordDate: document.querySelector('#recordDate'),
  companySelect: document.querySelector('#companySelect'),
  projectSelect: document.querySelector('#projectSelect'),
  projectCompanySelect: document.querySelector('#projectCompanySelect'),
  companyForm: document.querySelector('#companyForm'),
  projectForm: document.querySelector('#projectForm'),
  newCompanyName: document.querySelector('#newCompanyName'),
  newCompanyContact: document.querySelector('#newCompanyContact'),
  newProjectName: document.querySelector('#newProjectName'),
  newProjectReference: document.querySelector('#newProjectReference'),
  workType: document.querySelector('#workType'),
  startTime: document.querySelector('#startTime'),
  endTime: document.querySelector('#endTime'),
  taskText: document.querySelector('#taskText'),
  taskSource: document.querySelector('#taskSource'),
  addTaskButton: document.querySelector('#addTaskButton'),
  taskList: document.querySelector('#taskList'),
  recordNotes: document.querySelector('#recordNotes'),
  clientName: document.querySelector('#clientName'),
  signatureCanvas: document.querySelector('#signatureCanvas'),
  clearSignatureButton: document.querySelector('#clearSignatureButton'),
  resetFormButton: document.querySelector('#resetFormButton'),
  recordList: document.querySelector('#recordList'),
  recordFilter: document.querySelector('#recordFilter'),
  recordMonthFilter: document.querySelector('#recordMonthFilter'),
  newRecordButton: document.querySelector('#newRecordButton'),
  printButton: document.querySelector('#printButton'),
  pageNav: document.querySelector('#pageNav'),
  overviewSection: document.querySelector('#overviewSection'),
  companiesSection: document.querySelector('#companiesSection'),
  projectsSection: document.querySelector('#projectsSection'),
  clientDirectory: document.querySelector('#clientDirectory'),
  projectDirectory: document.querySelector('#projectDirectory')
};

const signaturePad = setupSignaturePad(els.signatureCanvas);
const recordTemplate = document.querySelector('#recordCardTemplate');

function syncSelects(companyId = '', projectId = '') {
  syncRecordCompanySelects({
    companySelect: els.companySelect,
    projectSelect: els.projectSelect,
    companies: store.getState().companies,
    selectedCompanyId: companyId,
    selectedProjectId: projectId
  });
}

const recordForm = createRecordFormController({
  elements: els,
  signaturePad,
  syncSelects,
  onSaved: refreshPage
});

function render(state) {
  syncSelects(els.companySelect.value, els.projectSelect.value);
  fillCompanyOptions(els.projectCompanySelect, state.companies);
  renderCompanyDirectory(els.clientDirectory, state.companies);
  renderProjectDirectory(els.projectDirectory, state.companies);
  renderRecordList({
    state,
    container: els.recordList,
    template: recordTemplate,
    month: els.recordMonthFilter.value,
    filter: els.recordFilter.value
  });
}

async function init() {
  const user = await requireRole('worker');
  if (!user) return;

  setupShell(user);

  setupSectionNav({
    role: 'worker',
    navEl: els.pageNav,
    sectionEls: {
      overviewSection: els.overviewSection,
      companiesSection: els.companiesSection,
      projectsSection: els.projectsSection
    }
  });

  setupCompanyForms({
    companyForm: els.companyForm,
    projectForm: els.projectForm,
    fields: els,
    onSaved: refreshPage
  });

  els.companySelect.addEventListener('change', () => syncSelects(els.companySelect.value));
  els.addTaskButton.addEventListener('click', () => recordForm.addTask());
  els.taskText.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      recordForm.addTask();
    }
  });
  els.recordForm.addEventListener('submit', recordForm.submitForm);
  els.recordList.addEventListener('click', (event) => {
    const deleteButton = event.target.closest('.delete-record');
    if (deleteButton) {
      recordForm.removeRecord(deleteButton.dataset.id);
      return;
    }
    const editButton = event.target.closest('.view-record');
    if (editButton) {
      const record = store.getState().records.find((item) => item.id === editButton.dataset.id);
      if (record) recordForm.openRecord(record);
    }
  });
  els.recordFilter.addEventListener('change', () => render(store.getState()));
  els.recordMonthFilter.addEventListener('change', () => render(store.getState()));
  els.resetFormButton.addEventListener('click', () => recordForm.resetForm());
  els.newRecordButton.addEventListener('click', () => recordForm.resetForm());
  els.printButton.addEventListener('click', () => window.print());
  els.clearSignatureButton.addEventListener('click', () => signaturePad.clear());

  store.subscribe(render);
  recordForm.resetForm();
  await store.reload();
}

init();
