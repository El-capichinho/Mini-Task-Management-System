const express = require("express");
const controller = require("../controllers/taskController");
const requireAuth = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth); // every task route needs a logged-in user

router.get("/", controller.getTasks);
router.get("/:id", controller.getTask);
router.post("/", controller.createTask);
router.put("/:id", controller.updateTask);
router.patch("/:id/status", controller.updateStatus);
router.delete("/:id", controller.deleteTask);

module.exports = router;