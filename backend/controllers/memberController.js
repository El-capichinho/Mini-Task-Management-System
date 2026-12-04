const db = require("../config/database");

// Members = registered users, with how many tasks each is assigned (for the Members page).
async function getMembers(req, res, next) {
  try {
    const [rows] = await db.query(
      `SELECT u.user_id AS id, u.full_name AS fullName, COUNT(t.task_id) AS taskCount
         FROM users u
         LEFT JOIN tasks t ON t.assigned_to = u.user_id
        GROUP BY u.user_id, u.full_name
        ORDER BY u.full_name`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

module.exports = { getMembers };