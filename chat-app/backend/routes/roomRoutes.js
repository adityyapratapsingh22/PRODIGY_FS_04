import { Router } from "express";
import mongoose from "mongoose";
import Room from "../models/Room.js";
import Message from "../models/Message.js";
import { requireAuth } from "../middleware/auth.js";
import { serializeMessage } from "../utils/serialize.js";

const router = Router();
router.use(requireAuth);

// List all rooms, flagging which ones the current user has joined
router.get("/", async (req, res) => {
  try {
    const rooms = await Room.find().sort({ name: 1 });
    res.json({
      rooms: rooms.map((r) => ({
        id: r._id.toString(),
        name: r.name,
        created_at: r.createdAt.toISOString(),
        member_count: r.members.length,
        joined: r.members.some((m) => m.toString() === req.user.id),
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load rooms" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Room name is required" });
    }
    const cleanName = name.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 40);

    const existing = await Room.findOne({ name: cleanName });
    if (existing) {
      return res.status(409).json({ error: "A room with that name already exists" });
    }

    const room = await Room.create({
      name: cleanName,
      createdBy: req.user.id,
      members: [req.user.id],
    });

    res.status(201).json({
      room: {
        id: room._id.toString(),
        name: room.name,
        created_by: room.createdBy?.toString() || null,
        created_at: room.createdAt.toISOString(),
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "A room with that name already exists" });
    }
    console.error(err);
    res.status(500).json({ error: "Could not create room" });
  }
});

router.post("/:roomId/join", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.roomId)) {
    return res.status(404).json({ error: "Room not found" });
  }
  try {
    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ error: "Room not found" });

    await Room.updateOne({ _id: room._id }, { $addToSet: { members: req.user.id } });

    res.json({
      room: {
        id: room._id.toString(),
        name: room.name,
        created_by: room.createdBy?.toString() || null,
        created_at: room.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not join room" });
  }
});

router.get("/:roomId/messages", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.roomId)) {
    return res.status(404).json({ error: "Room not found" });
  }
  try {
    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ error: "Room not found" });

    const messages = await Message.find({ room: room._id })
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
