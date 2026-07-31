// Keeps outgoing JSON shaped the same way it was under SQLite (snake_case,
// numeric-looking `id` fields become Mongo ObjectId strings) so the React
// frontend needs no changes.

export function serializeUser(doc) {
  return {
    id: doc._id.toString(),
    username: doc.username,
    email: doc.email,
    avatarColor: doc.avatarColor,
  };
}

// `sender` can be a populated user doc (from .populate('sender', ...)) or a
// plain user doc fetched separately (e.g. in the socket handler).
export function serializeMessage(doc, sender = doc.sender) {
  const senderId = sender._id ? sender._id.toString() : sender.toString();
  return {
    id: doc._id.toString(),
    room_id: doc.room ? doc.room.toString() : null,
    sender_id: senderId,
    receiver_id: doc.receiver ? doc.receiver.toString() : null,
    sender_username: sender.username,
    sender_avatar_color: sender.avatarColor,
    content: doc.content,
    file_url: doc.fileUrl,
    file_name: doc.fileName,
    file_type: doc.fileType,
    created_at: doc.createdAt.toISOString(),
  };
}
