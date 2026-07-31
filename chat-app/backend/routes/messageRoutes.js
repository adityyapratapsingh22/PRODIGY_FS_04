import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Message from "../models/Message.js";
import { requireAuth } from "../middleware/auth.js";
import { serializeMessage } from "../utils/serialize.js";

const router = Router();
router.use(requireAuth);

router.get("/private/:userId", async (req, res) => {
  const otherId = req.params.userId;
  if (!mongoose.isValidObjectId(otherId)) {
    return res.status(404).json({ error: "User not found" });
  }

  try {
    const otherUser = await User.findById(otherId);
    if (!otherUser) return res.status(404).json({ error: "User not found" });

    const messages = await Message.find({
      $or: [
        { sender: req.user.id, receiver: otherId },
        { sender: otherId, receiver: req.user.id },
      ],
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .populate("sender", "username avatarColor");

    res.json({ messages: messages.map((m) => serializeMessage(m)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load messages" });
  }
});

export default router;
