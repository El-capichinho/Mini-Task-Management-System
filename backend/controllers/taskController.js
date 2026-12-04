const db = require("../config/database");

const PRIORITIES = new Set(["Low", "Medium", "High", "Critical"]);
const STATUSES = new Set(["Pending", "In Progress", "Completed"]);

// SQL column names (snake_case) -> the JSON names the frontend will use (camelCase).
const SELECT_TASK = `
  SELECT t.task_id        AS id,
         t.title          AS title,
         t.description    AS description,
         t.priority       AS priority,
         t.status         AS status,
         t.due_date       AS dueDate,
         t.user_id        AS createdBy,
         t.assigned_to    AS assignedTo,
         u.full_name      AS assignedMember
    FROM tasks t
    LEFT JOIN users u ON u.user_id = t.assigned_to`;

// Validates the request body and returns { error } or { values }.
function parseTask(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const assignedTo = Number(body.assignedTo);

  if (!title) return { error: "A task title is required." };
  if (title.length > 150) return { error: "Title must be 150 characters or fewer." };
  if (!Number.isInteger(assignedTo) || assignedTo < 1) {
    return { error: "An assigned member is required." };
  }
  if (!PRIORITIES.has(body.priority)) return { error: "Invalid task priority." };
  if (!STATUSES.has(body.status)) return { error: "Invalid task status." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.dueDate || "") || Number.isNaN(Date.parse(body.dueDate))) {
    return { error: "A valid due date (YYYY-MM-DD) is required." };
  }

  return {
    values: {
      title,
      description,
      assignedTo,
      priority: body.priority,
      status: body.status,
      dueDate: body.dueDate
    }
  };
}

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: "Invalid task id." });
    return null;
  }
  return id;
}

async function findTask(id) {
  const [rows] = await db.execute(`${SELECT_TASK} WHERE t.task_id = ?`, [id]);
  return rows[0] || null;
}

async function memberExists(userId) {
  const [rows] = await db.execute("SELECT 1 FROM users WHERE user_id = ?", [userId]);
  return rows.length > 0;
}

// Only the creator or the assignee may change a task.
const canEdit = (task, userId) => task.createdBy === userId || task.assignedTo === userId;

async function getTasks(req, res, next) {
  try {
    const [tasks] = await db.query(`${SELECT_TASK} ORDER BY t.task_id DESC`);
    res.json(tasks);
  } catch (error) {
    next(error);
  }
}

async function getTask(req, res, next) {
  try {
    const id = parseId(req, res);
    if (!id) return;
    const task = await findTask(id);
    if (!task) return res.status(404).json({ error: "Task not found." });
    res.json(task);
  } catch (error) {
    next(error);
  }
}

async function createTask(req, res, next) {
  try {
    const { error, values } = parseTask(req.body);
    if (error) return res.status(400).json({ error });
    if (!(await memberExists(values.assignedTo))) {
      return res.status(400).json({ error: "Assigned member does not exist." });
    }

    const [result] = await db.execute(
      `INSERT INTO tasks (user_id, assigned_to, title, description, priority, status, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        values.assignedTo,
        values.title,
        values.description,
        values.priority,
        values.status,
        values.dueDate
      ]
    );
    res.status(201).json(await findTask(result.insertId));
  } catch (error) {
    next(error);
  }
}

async function updateTask(req, res, next) {
  try {
    const id = parseId(req, res);
    if (!id) return;

    const existing = await findTask(id);
    if (!existing) return res.status(404).json({ error: "Task not found." });
    if (!canEdit(existing, req.user.id)) {
      return res.status(403).json({ error: "Only the creator or assignee can edit this task." });
    }

    const { error, values } = parseTask(req.body);
    if (error) return res.status(400).json({ error });
    if (!(await memberExists(values.assignedTo))) {
      return res.status(400).json({ error: "Assigned member does not exist." });
    }

    await db.execute(
      `UPDATE tasks
          SET title = ?, description = ?, assigned_to = ?, priority = ?, status = ?, due_date = ?
        WHERE task_id = ?`,
      [values.title, values.description, values.assignedTo, values.priority, values.status, values.dueDate, id]
    );
    res.json(await findTask(id));
  } catch (error) {
    next(error);
  }
}

// Lightweight endpoint for the "click the status pill to cycle it" interaction.
async function updateStatus(req, res, next) {
  try {
    const id = parseId(req, res);
    if (!id) return;
    if (!STATUSES.has(req.body.status)) return res.status(400).json({ error: "Invalid task status." });

    const existing = await findTask(id);
    if (!existing) return res.status(404).json({ error: "Task not found." });
    if (!canEdit(existing, req.user.id)) {
      return res.status(403).json({ error: "Only the creator or assignee can edit this task." });
    }

    await db.execute("UPDATE tasks SET status = ? WHERE task_id = ?", [req.body.status, id]);
    res.json(await findTask(id));
  } catch (error) {
    next(error);
  }
}

async function deleteTask(req, res, next) {
  try {
    const id = parseId(req, res);
    if (!id) return;

    const existing = await findTask(id);
    if (!existing) return res.status(404).json({ error: "Task not found." });
    if (existing.createdBy !== req.user.id) {
      return res.status(403).json({ error: "Only the creator can delete this task." });
    }

    await db.execute("DELETE FROM tasks WHERE task_id = ?", [id]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

module.exports = { getTasks, getTask, createTask, updateTask, updateStatus, deleteTask };