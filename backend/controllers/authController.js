const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/database");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
    return jwt.sign(
        { sub: user.user_id, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );
}

function publicUser(user) {
    return {
        id: user.user_id,
        full_name: user.full_name,
        email: user.email
    };
}

async function register(req, res, next) {
    try {
        const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";

        if (!fullName) return res.status(400).json({ error: "Please provide your full name" });
        if (!email) return res.status(400).json({ error: "Please provide your email" });
        if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Please provide a valid email" });
        if (password.length < 8) {
            return res.status(400).json({ error: "Password must be at least 8 characters long" });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            "INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)",
            [fullName, email, passwordHash]
        );

        const user = { user_id: result.insertId, full_name: fullName, email };
        return res.status(201).json({ token: signToken(user), user: publicUser(user) });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(400).json({ error: "An account with that email already exists." });
        }
        return next(error);
    }
}

async function login(req, res, next) {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";

        if (!email || !password) {
            return res.status(400).json({ error: "Enter your email and password." });
        }

        const [rows] = await db.execute(
            "SELECT user_id, full_name, email, password_hash FROM users WHERE email = ?",
            [email]
        );
        const user = rows[0];

        // Use the same response for unknown emails and wrong passwords.
        const ok = user && (await bcrypt.compare(password, user.password_hash));
        if (!ok) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        return res.json({ token: signToken(user), user: publicUser(user) });
    } catch (error) {
        return next(error);
    }
}

async function me(req, res, next) {
    try {
        const [rows] = await db.execute(
            "SELECT user_id, full_name, email FROM users WHERE user_id = ?",
            [req.user.id]
        );
        if (!rows.length) return res.status(401).json({ error: "Account no longer exists." });
        return res.json({ user: publicUser(rows[0]) });
    } catch (error) {
        return next(error);
    }
}

module.exports = { register, login, me };