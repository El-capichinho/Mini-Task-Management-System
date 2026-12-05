const db = require("../config/database");

const allowedPriorities = new Set(["Critical", "High", "Medium", "Low"]);
const allowedStatuses = new Set(["To Do", "In Progress", "Completed"]);

function validateTask(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const assignedMember = typeof body.assignedMember === "string" ? body.assignedMember.trim() : "";
  const priority = body.priority;
  const status = body.status;
  const dueDate = body.dueDate;

  if (!title) return "A task title is required.";
  if (!assignedMember) return "An assigned member is required.";
  if (!allowedPriorities.has(priority)) return "Invalid task priority.";
  if (!allowedStatuses.has(status)) return "Invalid task status.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate || "")) return "A valid due date is required.";

  return null;
}

function taskValues(body) {
  return {
    title: body.title.trim(),
    description: typeof body.description === "string" ? body.description.trim() : "",
    assignedMember: body.assignedMember.trim(),
    priority: body.priority,
    status: body.status,
    dueDate: body.dueDate
  };
}

async function getTasks(req, res, next) {
  try {
    const [tasks] = await db.query(
      "SELECT id, title, description, assignedMember, priority, status, dueDate FROM tasks ORDER BY id DESC"
    );
    res.json(tasks);
  } catch (error) {
    next(error);
  }
}

async function getTask(req, res, next) {
  try {
    const [rows] = await db.execute(
      "SELECT id, title, description, assignedMember, priority, status, dueDate FROM tasks WHERE id = ?",
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "Task not found." });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
}

async function createTask(req, res, next) {
  try {
    const error = validateTask(req.body);
    if (error) return res.status(400).json({ error });
    const task = taskValues(req.body);
    const [result] = await db.execute(
      "INSERT INTO tasks (title, description, assignedMember, priority, status, dueDate) VALUES (?, ?, ?, ?, ?, ?)",
      [task.title, task.description, task.assignedMember, task.priority, task.status, task.dueDate]
    );
    res.status(201).json({ id: result.insertId, ...task });
  } catch (error) {
    next(error);
  }
}

async function updateTask(req, res, next) {
  try {
    const error = validateTask(req.body);
    if (error) return res.status(400).json({ error });
    const task = taskValues(req.body);
    const [result] = await db.execute(
      "UPDATE tasks SET title = ?, description = ?, assignedMember = ?, priority = ?, status = ?, dueDate = ? WHERE id = ?",
      [task.title, task.description, task.assignedMember, task.priority, task.status, task.dueDate, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: "Task not found." });
    res.json({ id: Number(req.params.id), ...task });
  } catch (error) {
    next(error);
  }
}

async function deleteTask(req, res, next) {
  try {
    const [result] = await db.execute("DELETE FROM tasks WHERE id = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Task not found." });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

module.exports = { getTasks, getTask, createTask, updateTask, deleteTask };