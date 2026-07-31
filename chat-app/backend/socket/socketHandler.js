import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Message from "../models/Message.js";
import { JWT_SECRET } from "../config.js";
import { serializeMessage } from "../utils/serialize.js";

// userId -> Set of socket ids (a user can have multiple tabs/devices open)
const onlineUsers = new Map();

function roomChannel(roomId) {
  return `room:${roomId}`;
}

function addOnlineSocket(userId, socketId) {
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socketId);
}

function removeOnlineSocket(userId, socketId) {
  const set = onlineUsers.get(userId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) onlineUsers.delete(userId);
}

export function attachSocketHandlers(io) {
  // Authenticate every incoming socket connection using the JWT issued at login
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      socket.user = payload; // { id, username, email }
      next();
    } catch (err) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.user.id;
    addOnlineSocket(userId, socket.id);

    // Auto-join socket to every room this user is a member of
    try {
      const memberRooms = await Room.find({ members: userId }).select("_id");
      memberRooms.forEach((room) => socket.join(roomChannel(room._id.toString())));
    } catch (err) {
      console.error("Failed to join member rooms:", err.message);
    }

    // Tell everyone this user is now online, and send the requester the current list
    io.emit("presence_update", { userId, online: true });
    socket.emit("online_users", Array.from(onlineUsers.keys()));

    socket.on("join_room", async (roomId) => {
      if (!mongoose.isValidObjectId(roomId)) return;
      try {
        const room = await Room.findById(roomId);
        if (!room) return;
        await Room.updateOne({ _id: room._id }, { $addToSet: { members: userId } });
        socket.join(roomChannel(roomId));
      } catch (err) {
        console.error("join_room error:", err.message);
      }
    });

    socket.on("send_room_message", async ({ roomId, content, fileUrl, fileName, fileType }) => {
      if (!roomId || (!content && !fileUrl) || !mongoose.isValidObjectId(roomId)) return;
      try {
        const room = await Room.findById(roomId);
        if (!room) return;

        const doc = await Message.create({
          room: room._id,
          sender: userId,
          content: content || null,
          fileUrl: fileUrl || null,
          fileName: fileName || null,
          fileType: fileType || null,
        });

        const sender = await User.findById(userId).select("username avatarColor");
        const message = serializeMessage(doc, sender);

        io.to(roomChannel(roomId)).emit("room_message", message);
      } catch (err) {
        console.error("send_room_message error:", err.message);
      }
    });

    socket.on("send_private_message", async ({ toUserId, content, fileUrl, fileName, fileType }) => {
      if (!toUserId || (!content && !fileUrl) || !mongoose.isValidObjectId(toUserId)) return;
      try {
        const recipient = await User.findById(toUserId).select("_id");
        if (!recipient) return;

        const doc = await Message.create({
          receiver: toUserId,
          sender: userId,
          content: content || null,
          fileUrl: fileUrl || null,
          fileName: fileName || null,
          fileType: fileType || null,
        });

        const sender = await User.findById(userId).select("username avatarColor");
        const message = serializeMessage(doc, sender);

        // Deliver to every open tab/device of both the sender and the recipient
        const targets = new Set([
          ...(onlineUsers.get(toUserId) || []),
          ...(onlineUsers.get(userId) || []),
        ]);
        targets.forEach((socketId) => io.to(socketId).emit("private_message", message));
      } catch (err) {
        console.error("send_private_message error:", err.message);
      }
    });

    socket.on("typing", ({ roomId, toUserId }) => {
      if (roomId) {
        socket.to(roomChannel(roomId)).emit("typing", { roomId, userId, username: socket.user.username });
      } else if (toUserId) {
        (onlineUsers.get(toUserId) || []).forEach((socketId) =>
          io.to(socketId).emit("typing", { toUserId: userId, userId, username: socket.user.username })
        );
      }
    });

    socket.on("stop_typing", ({ roomId, toUserId }) => {
      if (roomId) {
        socket.to(roomChannel(roomId)).emit("stop_typing", { roomId, userId });
      } else if (toUserId) {
        (onlineUsers.get(toUserId) || []).forEach((socketId) =>
          io.to(socketId).emit("stop_typing", { toUserId: userId, userId })
        );
      }
    });

    socket.on("disconnect", () => {
      removeOnlineSocket(userId, socket.id);
      if (!onlineUsers.has(userId)) {
        io.emit("presence_update", { userId, online: false });
      }
    });
  });
}

export { onlineUsers };
