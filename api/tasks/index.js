import { requireUser, isRecord, json, methodNotAllowed, withApiErrors } from "../../lib/api.js";
import { getTasksCollection } from "../../lib/mongodb.js";
import { validateRecurrence } from "../../lib/recurrence.js";

const categories = new Set(["daily", "project", "maintenance"]);
const priorities = new Set(["low", "normal", "high"]);

function validateTask(body) {
  if (!isRecord(body)) return "Os dados enviados são inválidos.";
  if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 120) {
    return "O título é obrigatório e deve ter até 120 caracteres.";
  }
  if (typeof (body.details ?? "") !== "string" || (body.details ?? "").length > 1000) {
    return "Os detalhes devem ter até 1.000 caracteres.";
  }
  if (!categories.has(body.category)) return "Selecione um tipo de tarefa válido.";
  if (!priorities.has(body.priority)) return "Selecione uma prioridade válida.";
  if (typeof (body.assignedTo ?? "") !== "string" || (body.assignedTo ?? "").length > 80) {
    return "O responsável informado é inválido.";
  }
  if (body.assignedTo && ![process.env.USER_1_NAME, process.env.USER_2_NAME].includes(body.assignedTo)) {
    return "Selecione um responsável válido.";
  }
  if (typeof (body.dueDate ?? "") !== "string" || (body.dueDate && !isValidDate(body.dueDate))) {
    return "Informe um prazo válido.";
  }
  const recurrenceError = validateRecurrence(body.recurrence ?? null, body.dueDate || "");
  if (recurrenceError) return recurrenceError;
  return null;
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function serializeTask(task) {
  return {
    id: task._id.toString(),
    title: task.title,
    details: task.details,
    category: task.category,
    priority: task.priority,
    assignedTo: task.assignedTo,
    dueDate: task.dueDate,
    recurrence: task.recurrence || null,
    status: task.status,
    createdBy: task.createdBy,
    createdAt: task.createdAt,
    completedAt: task.completedAt,
  };
}

export { validateTask, isValidDate, serializeTask, categories, priorities };

export default async function handler(req, res) {
  return withApiErrors(res, async () => {
    if (!["GET", "POST"].includes(req.method)) return methodNotAllowed(res, ["GET", "POST"]);
    const user = requireUser(req, res);
    if (!user) return;
    const collection = await getTasksCollection();

    if (req.method === "GET") {
      const documents = await collection.find({}).sort({ createdAt: -1 }).toArray();
      return json(res, 200, { tasks: documents.map(serializeTask) });
    }

    const validationError = validateTask(req.body);
    if (validationError) return json(res, 400, { error: validationError });
    const now = new Date();
    const task = {
      title: req.body.title.trim(),
      details: (req.body.details || "").trim(),
      category: req.body.category,
      priority: req.body.priority,
      assignedTo: (req.body.assignedTo || "").trim(),
      dueDate: req.body.dueDate || "",
      recurrence: req.body.recurrence || null,
      status: "open",
      createdBy: user.id,
      createdAt: now,
      completedAt: null,
    };
    const result = await collection.insertOne(task);
    return json(res, 201, { task: serializeTask({ ...task, _id: result.insertedId }) });
  });
}
