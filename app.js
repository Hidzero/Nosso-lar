const loginView = document.querySelector("#login-view");
const appView = document.querySelector("#app-view");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");
const taskForm = document.querySelector("#task-form");
const taskDialog = document.querySelector("#task-dialog");
const taskList = document.querySelector("#task-list");
const taskError = document.querySelector("#task-error");
const notice = document.querySelector("#notice");

const categoryLabels = { daily: "Dia a dia", project: "Projeto", maintenance: "Manutenção" };
const priorityLabels = { low: "Quando der", normal: "Normal", high: "Importante" };
let tasks = [];
let currentUser = null;
let activeFilter = "open";
let categoryFilter = "all";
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

function createTaskCard(task) {
  const card = document.createElement("article");
  card.className = `task-card${task.status === "done" ? " is-done" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.className = "task-check";
  checkbox.type = "checkbox";
  checkbox.checked = task.status === "done";
  checkbox.setAttribute("aria-label", `${checkbox.checked ? "Reabrir" : "Concluir"} tarefa: ${task.title}`);
  checkbox.addEventListener("change", () => updateTask(task.id, { status: checkbox.checked ? "done" : "open" }));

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

function renderTasks() {
  updateSummary();
  taskList.replaceChildren();
  const visibleTasks = tasks
    .filter((task) => activeFilter === "all" || task.status === activeFilter)
    .filter((task) => categoryFilter === "all" || task.category === categoryFilter)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "open" ? -1 : 1;
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  if (!visibleTasks.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const heading = document.createElement("strong");
    heading.textContent = activeFilter === "done" ? "Ainda não há tarefas concluídas." : "Tudo em dia por aqui.";
    const description = document.createElement("p");
    description.textContent = activeFilter === "done" ? "Quando vocês finalizarem uma tarefa, ela aparece aqui." : "Adicione uma tarefa para começar a organizar a casa.";
    empty.append(heading, description);
    taskList.append(empty);
    return;
  }

  taskList.append(...visibleTasks.map(createTaskCard));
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
    const data = await request(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(changes),
    });
    tasks = tasks.map((task) => task.id === id ? data.task : task);
    renderTasks();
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
  taskDialog.showModal();
  taskForm.elements.title.focus();
}

function fillAssignees() {
  const select = taskForm.elements.assignedTo;
  select.replaceChildren(new Option("Sem responsável", ""));
  for (const name of currentUser?.members || []) {
    select.add(new Option(name, name));
  }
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
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab === button));
  renderTasks();
});

document.querySelector("#category-filter").addEventListener("change", (event) => {
  categoryFilter = event.target.value;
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
