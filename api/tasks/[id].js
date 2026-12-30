import { ObjectId } from "mongodb";
import { requireUser, isRecord, json, methodNotAllowed, withApiErrors } from "../../lib/api.js";
import { getTasksCollection } from "../../lib/mongodb.js";
import { validateTask, isValidDate, serializeTask } from "./index.js";

export default async function handler(req, res) {
  return withApiErrors(res, async () => {
    if (!["PATCH", "DELETE"].includes(req.method)) return methodNotAllowed(res, ["PATCH", "DELETE"]);
    const user = requireUser(req, res);
    if (!user) return;
    if (!ObjectId.isValid(req.query.id)) return json(res, 400, { error: "A tarefa informada é inválida." });
    const collection = await getTasksCollection();
    const id = new ObjectId(req.query.id);

    if (req.method === "DELETE") {
      const result = await collection.deleteOne({ _id: id });
      if (!result.deletedCount) return json(res, 404, { error: "Essa tarefa não foi encontrada." });
      return json(res, 200, { ok: true });
    }

    if (!isRecord(req.body)) return json(res, 400, { error: "Os dados enviados são inválidos." });
    const allowedFields = ["title", "details", "category", "priority", "assignedTo", "dueDate", "status"];
    const keys = Object.keys(req.body);
    if (!keys.length || keys.some((key) => !allowedFields.includes(key))) {
      return json(res, 400, { error: "A atualização contém campos inválidos." });
    }

    const current = await collection.findOne({ _id: id });
    if (!current) return json(res, 404, { error: "Essa tarefa não foi encontrada." });
    const merged = {
      title: req.body.title ?? current.title,
      details: req.body.details ?? current.details,
      category: req.body.category ?? current.category,
      priority: req.body.priority ?? current.priority,
      assignedTo: req.body.assignedTo ?? current.assignedTo,
      dueDate: req.body.dueDate ?? current.dueDate,
    };
    const validationError = validateTask(merged);
    if (validationError) return json(res, 400, { error: validationError });
    if (req.body.dueDate !== undefined && req.body.dueDate !== "" && !isValidDate(req.body.dueDate)) {
      return json(res, 400, { error: "Informe um prazo válido." });
    }
    if (req.body.status !== undefined && !["open", "done"].includes(req.body.status)) {
      return json(res, 400, { error: "O status informado é inválido." });
    }

    const update = {};
    if (req.body.title !== undefined) update.title = merged.title.trim();
    if (req.body.details !== undefined) update.details = merged.details.trim();
    if (req.body.category !== undefined) update.category = merged.category;
    if (req.body.priority !== undefined) update.priority = merged.priority;
    if (req.body.assignedTo !== undefined) update.assignedTo = merged.assignedTo.trim();
    if (req.body.dueDate !== undefined) update.dueDate = merged.dueDate;
    if (req.body.status !== undefined) {
      update.status = req.body.status;
      update.completedAt = req.body.status === "done" ? (current.status === "done" ? current.completedAt : new Date()) : null;
    }
    await collection.updateOne({ _id: id }, { $set: update });
    const task = await collection.findOne({ _id: id });
    return json(res, 200, { task: serializeTask(task) });
  });
}
