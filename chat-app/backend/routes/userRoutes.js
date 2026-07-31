import { Router } from "express";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user.id } })
      .select("username avatarColor")
      .sort({ username: 1 });

    res.json({
      users: users.map((u) => ({
        id: u._id.toString(),
        username: u.username,
        avatarColor: u.avatarColor,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load users" });
  }
});

export default router;
