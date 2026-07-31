import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Room from "../models/Room.js";
import { JWT_SECRET } from "../config.js";
import { requireAuth } from "../middleware/auth.js";
import { serializeUser } from "../utils/serialize.js";

const router = Router();

const AVATAR_COLORS = [
  "#5B8DEF", "#F2B84B", "#E8654F", "#4FBF8B",
  "#B085F5", "#4FC3D9", "#F27CA4", "#8AA6E8",
];

function issueToken(user) {
  return jwt.sign(
    { id: user._id.toString(), username: user.username, email: user.email },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

router.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: "Username, email, and password are required" });
    }
    if (username.trim().length < 2) {
      return res.status(400).json({ error: "Username must be at least 2 characters" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanUsername = username.trim();

    const existing = await User.findOne({ $or: [{ email: cleanEmail }, { username: cleanUsername }] });
    if (existing) {
      return res.status(409).json({ error: "Username or email is already taken" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      avatarColor,
    });

    // Auto-join the default "general" room
    const general = await Room.findOne({ name: "general" });
    if (general) {
      await Room.updateOne({ _id: general._id }, { $addToSet: { members: user._id } });
    }

    const token = issueToken(user);
    res.status(201).json({ token, user: serializeUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "Username or email is already taken" });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = issueToken(user);
    res.json({ token, user: serializeUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user: serializeUser(user) });
});

export default router;
