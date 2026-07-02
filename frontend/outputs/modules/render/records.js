import { getCompany, getProject, recordsForMonth, sortRecordsByDateDesc } from '../data-helpers.js';
import { deleteRecord, saveRecord } from '../api-client.js';
import { escapeHtml, getRecordStatus, getBillingLabel, getRecordMeta } from '../ui.js';

function renderTaskList(container, tasks, onRemove) {
  container.innerHTML = tasks.map((task, index) => `
    <li>
      <span>${escapeHtml(task.text)}</span>
      <span class="task-source">${task.source}</span>
      <button class="remove-task" type="button" data-index="${index}" title="Remove task">x</button>
    </li>
  `).join('');

  if (onRemove) {
    container.onclick = (event) => {
      if (!event.target.matches('.remove-task')) return;
      onRemove(Number(event.target.dataset.index));
    };
  }
}

function renderRecordList({ state, container, template, month = '', filter = 'all' }) {
  const records = sortRecordsByDateDesc(
    recordsForMonth(state.records, month).filter((record) => {
      if (filter === 'signed') return Boolean(record.signature || record.clientName);
      if (filter === 'unsigned') return !record.signature && !record.clientName;
      if (filter === 'billable') return record.billable && Number(record.rate) > 0;
      return true;
    })
  );

  container.innerHTML = '';

  records.forEach((record) => {
    const node = template.content.firstElementChild.cloneNode(true);
    const company = getCompany(state, record.companyId);
    const project = getProject(state, record.companyId, record.projectId);
    const signed = Boolean(record.signature || record.clientName);
    const priced = record.billable && Number(record.rate) > 0;

    node.querySelector('.record-title').textContent = company?.name || 'Unknown company';
    node.querySelector('.record-meta').textContent = getRecordMeta(record, project);
    node.querySelector('.status-pill').textContent = getRecordStatus(record);
    node.querySelector('.status-pill').classList.toggle('signed', signed);
    node.querySelector('.status-pill').classList.toggle('priced', priced);
    node.querySelector('.record-tasks').textContent = record.tasks.map((task) => task.text).join('; ');
    node.querySelector('.record-amount').textContent = getBillingLabel(record);
    node.querySelector('.view-record').dataset.id = record.id;
    node.querySelector('.delete-record').dataset.id = record.id;
    container.appendChild(node);
  });
}

function createRecordFormController({
  elements,
  signaturePad,
  syncSelects,
  onSaved
}) {
  let draftTasks = [];
  let activeRecordId = null;

  function renderTasks() {
    renderTaskList(elements.taskList, draftTasks, (index) => {
      draftTasks.splice(index, 1);
      renderTasks();
    });
  }

  function resetForm() {
    activeRecordId = null;
    draftTasks = [];
    elements.recordDate.value = new Date().toISOString().slice(0, 10);
    elements.workType.value = 'Site Visit';
    elements.startTime.value = '';
    elements.endTime.value = '';
    elements.taskText.value = '';
    elements.recordNotes.value = '';
    elements.clientName.value = '';
    signaturePad.clear();
    syncSelects();
    renderTasks();
  }

  function addTask() {
    const text = elements.taskText.value.trim();
    if (!text) return;
    draftTasks.push({ text, source: elements.taskSource.value });
    elements.taskText.value = '';
    renderTasks();
  }

  function openRecord(record) {
    activeRecordId = record.id;
    elements.recordDate.value = record.date;
    syncSelects(record.companyId, record.projectId);
    elements.workType.value = record.workType;
    elements.startTime.value = record.startTime || '';
    elements.endTime.value = record.endTime || '';
    draftTasks = [...record.tasks];
    elements.recordNotes.value = record.notes;
    elements.clientName.value = record.clientName;
    signaturePad.setDirty(Boolean(record.signature));
    signaturePad.drawImage(record.signature);
    renderTasks();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submitForm(event) {
    event.preventDefault();
    if (!draftTasks.length) {
      elements.taskText.focus();
      return;
    }

    try {
      const result = await saveRecord({
        id: activeRecordId,
        date: elements.recordDate.value,
        companyId: elements.companySelect.value,
        projectId: elements.projectSelect.value,
        workType: elements.workType.value,
        startTime: elements.startTime.value || '',
        endTime: elements.endTime.value || '',
        tasks: draftTasks,
        notes: elements.recordNotes.value.trim(),
        clientName: elements.clientName.value.trim(),
        signature: signaturePad.getDataUrl()
      });
      activeRecordId = result.record.id;
      await onSaved();
      resetForm();
    } catch (error) {
      console.error(error);
    }
  }

  async function removeRecord(id) {
    if (!window.confirm('Delete this record from the database?')) return;

    try {
      await deleteRecord(id);
      await onSaved();
    } catch (error) {
      console.error(error);
    }
  }

  return {
    resetForm,
    addTask,
    openRecord,
    submitForm,
    removeRecord,
    renderTasks
  };
}

export { renderTaskList, renderRecordList, createRecordFormController };
