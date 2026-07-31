import { useState } from "react";
import { Plus, LogOut, Hash, X } from "lucide-react";
import { initials } from "../utils.js";

export default function Sidebar({
  user,
  rooms,
  dmUsers,
  onlineUserIds,
  unread,
  activeConversation,
  onSelectRoom,
  onSelectDm,
  onCreateRoom,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const [newRoomName, setNewRoomName] = useState("");
  const [creating, setCreating] = useState(false);

  async function handleCreateRoom(e) {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    setCreating(true);
    try {
      await onCreateRoom(newRoomName.trim());
      setNewRoomName("");
    } finally {
      setCreating(false);
    }
  }

  return (
    <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
      <div className="sidebar-header">
        <div className="brand-row">
          <span className="dot" /> Signal Room
          {onCloseMobile && (
            <button
              className="icon-btn"
              style={{ marginLeft: "auto" }}
              onClick={onCloseMobile}
              aria-label="Close menu"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <div className="me-row">
          <div className="avatar" style={{ background: user.avatarColor }}>
            {initials(user.username)}
          </div>
          <div>
            <div className="name">{user.username}</div>
            <div className="email">{user.email}</div>
          </div>
          <button className="logout-btn" onClick={onLogout} title="Log out" aria-label="Log out">
            <LogOut size={15} />
          </button>
        </div>
      </div>

      <div className="sidebar-scroll">
        <div className="sidebar-section">
          <div className="sidebar-section-title">Rooms</div>
          {rooms.map((room) => (
            <button
              key={room.id}
              className={`conv-item ${
                activeConversation?.type === "room" && activeConversation.id === room.id
                  ? "active"
                  : ""
              }`}
              onClick={() => onSelectRoom(room)}
            >
              <div className="conv-hash">
                <Hash size={14} />
              </div>
              <span className="conv-name">{room.name}</span>
              {unread[`room:${room.id}`] > 0 && (
                <span className="unread-badge">{unread[`room:${room.id}`]}</span>
              )}
            </button>
          ))}

          <form className="new-room-form" onSubmit={handleCreateRoom}>
            <input
              placeholder="new-room-name"
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              maxLength={40}
            />
            <button type="submit" disabled={creating} aria-label="Create room">
              <Plus size={15} />
            </button>
          </form>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-title">Direct messages</div>
          {dmUsers.length === 0 && (
            <div className="empty-hint">No other users have signed up yet.</div>
          )}
          {dmUsers.map((u) => (
            <button
              key={u.id}
              className={`conv-item ${
                activeConversation?.type === "dm" && activeConversation.id === u.id
                  ? "active"
                  : ""
              }`}
              onClick={() => onSelectDm(u)}
            >
              <div className="presence-wrap">
                <div className="avatar sm" style={{ background: u.avatarColor }}>
                  {initials(u.username)}
                </div>
                <span
                  className={`presence-dot ${onlineUserIds.has(u.id) ? "online" : ""}`}
                  title={onlineUserIds.has(u.id) ? "Online" : "Offline"}
                />
              </div>
              <span className="conv-name">{u.username}</span>
              {unread[`dm:${u.id}`] > 0 && (
                <span className="unread-badge">{unread[`dm:${u.id}`]}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
