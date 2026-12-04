const express = require("express");
const controller = require("../controllers/memberController");
const requireAuth = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, controller.getMembers);

module.exports = router;