const loginView = document.querySelector("#login-view");
const appView = document.querySelector("#app-view");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");
const taskForm = document.querySelector("#task-form");
const taskDialog = document.querySelector("#task-dialog");
const taskList = document.querySelector("#task-list");
const taskError = document.querySelector("#task-error");
const notice = document.querySelector("#notice");
const filtersDialog = document.querySelector("#filters-dialog");

const categoryLabels = { daily: "Dia a dia", project: "Projeto", maintenance: "Manutenção" };
const priorityLabels = { low: "Quando der", normal: "Normal", high: "Importante" };
let tasks = [];
let currentUser = null;
let activeFilter = "open";
let categoryFilter = "all";
let assigneeFilter = "all";
let priorityFilter = "all";
let dueFilter = "all";
let recurrenceFilter = "all";
let textFilter = "";
let dateFromFilter = "";
let dateToFilter = "";
let currentPage = 1;
const tasksPerPage = 10;
let editingTaskId = null;

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new Error("Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "Não foi possível concluir a operação.");
  }
  return payload;
}

function showNotice(message) {
  notice.textContent = message;
  notice.hidden = !message;
}

function showView(isSignedIn) {
  loginView.hidden = isSignedIn;
  appView.hidden = !isSignedIn;
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" }).format(new Date(year, month - 1, day));
}

function updateSummary() {
  document.querySelector("#open-count").textContent = tasks.filter((task) => task.status === "open").length;
  document.querySelector("#done-count").textContent = tasks.filter((task) => task.status === "done").length;
}

function makeChip(text, className = "") {
  const chip = document.createElement("span");
  chip.className = `chip ${className}`.trim();
  chip.textContent = text;
  return chip;
}

function updateFilterSummary() {
  const active = [];
  const categorySelect = document.querySelector("#category-filter");
  const assigneeSelect = document.querySelector("#assignee-filter");
  const prioritySelect = document.querySelector("#priority-filter");
  const dueSelect = document.querySelector("#due-filter");
  const recurrenceSelect = document.querySelector("#recurrence-filter");
  const dateFrom = document.querySelector("#date-from-filter").value;
  const dateTo = document.querySelector("#date-to-filter").value;
  const dateRangeError = document.querySelector("#date-range-error");
  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  dateRangeError.hidden = !hasInvalidDateRange;
  if (categoryFilter !== "all") active.push(categorySelect.selectedOptions[0].textContent);
  if (assigneeFilter !== "all") active.push(assigneeSelect.selectedOptions[0].textContent);
  if (priorityFilter !== "all") active.push(prioritySelect.selectedOptions[0].textContent);
  if (dueFilter !== "all") active.push(dueSelect.selectedOptions[0].textContent);
  if (recurrenceFilter !== "all") active.push(recurrenceSelect.selectedOptions[0].textContent);
  if (dateFrom || dateTo) {
    active.push(`Prazo: ${dateFrom ? formatDate(dateFrom) : "qualquer data"} – ${dateTo ? formatDate(dateTo) : "qualquer data"}`);
  }
  if (textFilter) active.push(`Busca: ${textFilter}`);

  const count = document.querySelector("#filter-count");
  count.textContent = active.length;
  count.hidden = active.length === 0;
  const summary = document.querySelector("#active-filter-summary");
  summary.textContent = active.join(" · ");
  summary.hidden = active.length === 0;
}

function createTaskCard(task) {
  const card = document.createElement("article");
  card.className = `task-card${task.status === "done" ? " is-done" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.className = "task-check";
  checkbox.type = "checkbox";
  checkbox.checked = task.status === "done";
  checkbox.disabled = checkbox.checked && Boolean(task.recurrence);
  checkbox.setAttribute("aria-label", `${checkbox.checked ? "Concluída" : "Concluir"} tarefa: ${task.title}`);
  if (!checkbox.disabled) {
    checkbox.addEventListener("change", () => updateTask(task.id, { status: checkbox.checked ? "done" : "open" }));
  }

  const copy = document.createElement("div");
  copy.className = "task-copy";
  const title = document.createElement("p");
  title.className = "task-title";
  title.textContent = task.title;
  copy.append(title);

  if (task.details) {
    const details = document.createElement("p");
    details.className = "task-details";
    details.textContent = task.details;
    copy.append(details);
  }

  const meta = document.createElement("div");
  meta.className = "task-meta";
  const categoryClass = task.category === "project" ? "chip-project" : task.category === "maintenance" ? "chip-maintenance" : "";
  meta.append(makeChip(categoryLabels[task.category] || "Dia a dia", categoryClass));
  if (task.priority === "high") meta.append(makeChip(priorityLabels.high, "chip-high"));
  if (task.assignedTo) meta.append(makeChip(task.assignedTo, "chip-assignee"));
  if (task.recurrence) meta.append(makeChip(recurrenceDescription(task.recurrence)));
  if (task.dueDate) {
    const overdue = task.status === "open" && task.dueDate < localDateString(new Date());
    meta.append(makeChip(`${overdue ? "Atrasada · " : "Até "}${formatDate(task.dueDate)}`, overdue ? "chip-overdue" : ""));
  }
  copy.append(meta);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const editButton = document.createElement("button");
  editButton.className = "icon-button";
  editButton.type = "button";
  editButton.textContent = "✎";
  editButton.setAttribute("aria-label", `Editar: ${task.title}`);
  editButton.addEventListener("click", () => openTaskDialog(task));
  const deleteButton = document.createElement("button");
  deleteButton.className = "icon-button";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", `Excluir: ${task.title}`);
  deleteButton.addEventListener("click", () => deleteTask(task.id));
  actions.append(editButton, deleteButton);

  card.append(checkbox, copy, actions);
  return card;
}

function recurrenceDescription(recurrence) {
  if (recurrence.type === "interval") {
    return `A cada ${recurrence.intervalDays} ${recurrence.intervalDays === 1 ? "dia" : "dias"}`;
  }
  const labels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return `Toda ${recurrence.weekdays.map((day) => labels[day]).join(", ")}`;
}

function isWithinNextWeek(value, today) {
  if (!value) return false;
  const start = new Date(`${today}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return value >= today && value <= localDateString(end);
}

function renderTasks() {
  updateSummary();
  updateFilterSummary();
  taskList.replaceChildren();
  const today = localDateString(new Date());
  const visibleTasks = tasks
    .filter((task) => activeFilter === "all" || task.status === activeFilter)
    .filter((task) => categoryFilter === "all" || task.category === categoryFilter)
    .filter((task) => assigneeFilter === "all" || task.assignedTo === assigneeFilter)
    .filter((task) => priorityFilter === "all" || task.priority === priorityFilter)
    .filter((task) => recurrenceFilter === "all" || (recurrenceFilter === "recurring" ? Boolean(task.recurrence) : !task.recurrence))
    .filter((task) => {
      if (!dateFromFilter && !dateToFilter) return true;
      if (!task.dueDate) return false;
      return (!dateFromFilter || task.dueDate >= dateFromFilter) && (!dateToFilter || task.dueDate <= dateToFilter);
    })
    .filter((task) => {
      if (dueFilter === "all") return true;
      if (dueFilter === "no-date") return !task.dueDate;
      if (task.status === "done" || !task.dueDate) return false;
      if (dueFilter === "overdue") return task.dueDate < today;
      if (dueFilter === "today") return task.dueDate === today;
      if (dueFilter === "week") return isWithinNextWeek(task.dueDate, today);
      return true;
    })
    .filter((task) => {
      if (!textFilter) return true;
      const searchableText = `${task.title} ${task.details || ""}`.toLocaleLowerCase("pt-BR");
      return searchableText.includes(textFilter);
    })
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "open" ? -1 : 1;
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  const totalPages = Math.ceil(visibleTasks.length / tasksPerPage);
  currentPage = Math.min(currentPage, Math.max(totalPages, 1));

  if (!visibleTasks.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const heading = document.createElement("strong");
    heading.textContent = activeFilter === "done" && categoryFilter === "all" && !textFilter
      ? "Ainda não há tarefas concluídas."
      : "Nenhuma tarefa encontrada.";
    const description = document.createElement("p");
    description.textContent = activeFilter === "open" && categoryFilter === "all" && !textFilter
      ? "Adicione uma tarefa ou ajuste os filtros."
      : "Experimente outros filtros para encontrar o que procura.";
    empty.append(heading, description);
    taskList.append(empty);
    document.querySelector("#pagination").hidden = true;
    return;
  }

  const startIndex = (currentPage - 1) * tasksPerPage;
  taskList.append(...visibleTasks.slice(startIndex, startIndex + tasksPerPage).map(createTaskCard));
  const pagination = document.querySelector("#pagination");
  pagination.hidden = totalPages <= 1;
  document.querySelector("#page-summary").textContent = `Página ${currentPage} de ${totalPages} · ${visibleTasks.length} tarefas`;
  document.querySelector("#previous-page-button").disabled = currentPage === 1;
  document.querySelector("#next-page-button").disabled = currentPage === totalPages;
}

function resetToFirstPage() {
  currentPage = 1;
}

async function loadTasks() {
  showNotice("");
  try {
    const data = await request("/api/tasks");
    tasks = data.tasks;
    renderTasks();
  } catch (error) {
    showNotice(error.message);
  }
}

async function updateTask(id, changes) {
  showNotice("");
  try {
    await request(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(changes),
    });
    await loadTasks();
  } catch (error) {
    showNotice(error.message);
    renderTasks();
  }
}

async function deleteTask(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task || !window.confirm(`Excluir "${task.title}"?`)) return;
  showNotice("");
  try {
    await request(`/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
    tasks = tasks.filter((item) => item.id !== id);
    renderTasks();
  } catch (error) {
    showNotice(error.message);
  }
}

function openTaskDialog(task = null) {
  editingTaskId = task?.id || null;
  taskForm.reset();
  taskError.hidden = true;
  taskError.textContent = "";
  document.querySelector("#dialog-title").textContent = task ? "Editar tarefa" : "Nova tarefa";
  taskForm.elements.title.value = task?.title || "";
  taskForm.elements.details.value = task?.details || "";
  taskForm.elements.category.value = task?.category || "daily";
  taskForm.elements.priority.value = task?.priority || "normal";
  taskForm.elements.assignedTo.value = task?.assignedTo || "";
  taskForm.elements.dueDate.value = task?.dueDate || "";
  const recurrence = task?.recurrence || null;
  document.querySelector("#recurrence-enabled").checked = Boolean(recurrence);
  taskForm.elements.recurrenceType.value = recurrence?.type || "interval";
  taskForm.elements.intervalDays.value = recurrence?.intervalDays || 1;
  taskForm.elements.recurrenceUntil.value = recurrence?.until || "";
  taskForm.querySelectorAll('input[name="weekdays"]').forEach((input) => {
    input.checked = recurrence?.type === "weekdays" && recurrence.weekdays.includes(Number(input.value));
  });
  updateRecurrenceFields();
  taskDialog.showModal();
  taskForm.elements.title.focus();
}

function fillAssignees() {
  const select = taskForm.elements.assignedTo;
  select.replaceChildren(new Option("Sem responsável", ""));
  for (const name of currentUser?.members || []) {
    select.add(new Option(name, name));
  }
  const filter = document.querySelector("#assignee-filter");
  filter.replaceChildren(new Option("Todos os responsáveis", "all"));
  for (const name of currentUser?.members || []) {
    filter.add(new Option(name, name));
  }
  updateFilterSummary();
}

function updateRecurrenceFields() {
  const enabled = document.querySelector("#recurrence-enabled").checked;
  const type = taskForm.elements.recurrenceType.value;
  const options = document.querySelector("#recurrence-options");
  const intervalFields = document.querySelector("#interval-fields");
  const weekdaysFields = document.querySelector("#weekdays-fields");
  options.hidden = !enabled;
  intervalFields.hidden = !enabled || type !== "interval";
  weekdaysFields.hidden = !enabled || type !== "weekdays";
  taskForm.elements.dueDate.required = enabled;
  taskForm.elements.intervalDays.required = enabled && type === "interval";
}

async function startApp(user) {
  currentUser = user;
  document.querySelector("#welcome-name").textContent = `Olá, ${user.name}`;
  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "numeric", month: "long",
  }).format(new Date());
  fillAssignees();
  showView(true);
  await loadTasks();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  const submit = loginForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const formData = new FormData(loginForm);
    const data = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: formData.get("email"), password: formData.get("password") }),
    });
    loginForm.reset();
    await startApp(data.user);
  } catch (error) {
    loginError.textContent = error.message;
    loginError.hidden = false;
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  try {
    await request("/api/auth/logout", { method: "POST", body: "{}" });
    tasks = [];
    currentUser = null;
    showView(false);
  } catch (error) {
    showNotice(error.message);
  }
});

document.querySelector("#new-task-button").addEventListener("click", () => openTaskDialog());
document.querySelector("#open-filters-button").addEventListener("click", () => filtersDialog.showModal());
document.querySelector("#close-filters-button").addEventListener("click", () => filtersDialog.close());
document.querySelector("#done-filters-button").addEventListener("click", () => filtersDialog.close());
filtersDialog.addEventListener("click", (event) => {
  if (event.target === filtersDialog) filtersDialog.close();
});
document.querySelector("#clear-filters-button").addEventListener("click", () => {
  activeFilter = "open";
  categoryFilter = "all";
  assigneeFilter = "all";
  priorityFilter = "all";
  dueFilter = "all";
  recurrenceFilter = "all";
  textFilter = "";
  dateFromFilter = "";
  dateToFilter = "";
  resetToFirstPage();
  document.querySelector("#category-filter").value = categoryFilter;
  document.querySelector("#assignee-filter").value = assigneeFilter;
  document.querySelector("#priority-filter").value = priorityFilter;
  document.querySelector("#due-filter").value = dueFilter;
  document.querySelector("#recurrence-filter").value = recurrenceFilter;
  document.querySelector("#text-filter").value = textFilter;
  document.querySelector("#date-from-filter").value = dateFromFilter;
  document.querySelector("#date-to-filter").value = dateToFilter;
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === activeFilter));
  renderTasks();
});
document.querySelector("#recurrence-enabled").addEventListener("change", updateRecurrenceFields);
taskForm.elements.recurrenceType.addEventListener("change", updateRecurrenceFields);
document.querySelector("#close-dialog-button").addEventListener("click", () => taskDialog.close());
document.querySelector("#cancel-task-button").addEventListener("click", () => taskDialog.close());
taskDialog.addEventListener("click", (event) => {
  if (event.target === taskDialog) taskDialog.close();
});

taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  taskError.hidden = true;
  const submit = taskForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  const form = new FormData(taskForm);
  const payload = {
    title: form.get("title"),
    details: form.get("details"),
    category: form.get("category"),
    priority: form.get("priority"),
    assignedTo: form.get("assignedTo"),
    dueDate: form.get("dueDate"),
    recurrence: document.querySelector("#recurrence-enabled").checked
      ? {
          type: form.get("recurrenceType"),
          intervalDays: form.get("recurrenceType") === "interval" ? Number(form.get("intervalDays")) : null,
          weekdays: form.get("recurrenceType") === "weekdays"
            ? form.getAll("weekdays").map(Number)
            : [],
          until: form.get("recurrenceUntil"),
        }
      : null,
  };
  try {
    if (editingTaskId) {
      const result = await request(`/api/tasks/${encodeURIComponent(editingTaskId)}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      tasks = tasks.map((task) => task.id === editingTaskId ? result.task : task);
    } else {
      const result = await request("/api/tasks", { method: "POST", body: JSON.stringify(payload) });
      tasks.push(result.task);
    }
    taskDialog.close();
    renderTasks();
  } catch (error) {
    taskError.textContent = error.message;
    taskError.hidden = false;
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#filters").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-filter]");
  if (!button) return;
  activeFilter = button.dataset.filter;
  resetToFirstPage();
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab === button));
  renderTasks();
});

document.querySelector("#category-filter").addEventListener("change", (event) => {
  categoryFilter = event.target.value;
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#assignee-filter").addEventListener("change", (event) => {
  assigneeFilter = event.target.value;
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#priority-filter").addEventListener("change", (event) => {
  priorityFilter = event.target.value;
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#due-filter").addEventListener("change", (event) => {
  dueFilter = event.target.value;
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#recurrence-filter").addEventListener("change", (event) => {
  recurrenceFilter = event.target.value;
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#text-filter").addEventListener("input", (event) => {
  textFilter = event.target.value.trim().toLocaleLowerCase("pt-BR");
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#date-from-filter").addEventListener("change", (event) => {
  dateFromFilter = event.target.value;
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#date-to-filter").addEventListener("change", (event) => {
  dateToFilter = event.target.value;
  resetToFirstPage();
  renderTasks();
});
document.querySelector("#previous-page-button").addEventListener("click", () => {
  currentPage = Math.max(1, currentPage - 1);
  renderTasks();
});
document.querySelector("#next-page-button").addEventListener("click", () => {
  currentPage += 1;
  renderTasks();
});

async function initialize() {
  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "numeric", month: "long",
  }).format(new Date());
  try {
    const data = await request("/api/auth/me");
    await startApp(data.user);
  } catch (error) {
    if (error.message !== "Faça login para continuar.") {
      loginError.textContent = error.message;
      loginError.hidden = false;
    }
    showView(false);
  }
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch((error) => {
    console.error("Não foi possível ativar o modo instalável:", error);
  }));
}

initialize();
