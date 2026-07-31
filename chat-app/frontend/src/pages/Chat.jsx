import { useEffect, useRef, useState, useCallback } from "react";
import { Menu } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { getSocket } from "../socket.js";
import api from "../api/api.js";
import Sidebar from "../components/Sidebar.jsx";
import MessageRow from "../components/MessageRow.jsx";
import Composer from "../components/Composer.jsx";
import ToastStack from "../components/ToastStack.jsx";
import { formatDayLabel, sameDay } from "../utils.js";

const TYPING_DISPLAY_TIMEOUT = 3000;

export default function Chat() {
  const { user, logout } = useAuth();

  const [rooms, setRooms] = useState([]);
  const [dmUsers, setDmUsers] = useState([]);
  const [onlineUserIds, setOnlineUserIds] = useState(new Set());
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState({});
  const [typingUsers, setTypingUsers] = useState({}); // userId -> username
  const [toasts, setToasts] = useState([]);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Refs let socket listeners read the latest state without re-subscribing on every change
  const activeConversationRef = useRef(activeConversation);
  activeConversationRef.current = activeConversation;
  const userRef = useRef(user);
  userRef.current = user;
  const typingTimers = useRef({});
  const messagesEndRef = useRef(null);

  const pushToast = useCallback((title, body) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, title, body }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  // --- Initial data load -------------------------------------------------
  useEffect(() => {
    async function loadInitialData() {
      const [roomsRes, usersRes] = await Promise.all([api.get("/rooms"), api.get("/users")]);
      setRooms(roomsRes.data.rooms);
      setDmUsers(usersRes.data.users);

      const general = roomsRes.data.rooms.find((r) => r.name === "general");
      if (general) {
        selectRoom(general, roomsRes.data.rooms);
      }
    }
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Socket listeners (subscribed once) ---------------------------------
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    function handleOnlineUsers(list) {
      setOnlineUserIds(new Set(list));
    }

    function handlePresenceUpdate({ userId, online }) {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (online) next.add(userId);
        else next.delete(userId);
        return next;
      });
    }

    function handleRoomMessage(message) {
      const active = activeConversationRef.current;
      const key = `room:${message.room_id}`;
      if (active?.type === "room" && active.id === message.room_id) {
        setMessages((prev) => [...prev, message]);
      } else {
        setUnread((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
        if (message.sender_id !== userRef.current.id) {
          pushToast(`#${message.sender_username ? message.sender_username : "room"}`, message.content || "Sent a file");
        }
      }
    }

    function handlePrivateMessage(message) {
      const active = activeConversationRef.current;
      const me = userRef.current.id;
      const otherId = message.sender_id === me ? message.receiver_id : message.sender_id;
      const key = `dm:${otherId}`;

      if (active?.type === "dm" && active.id === otherId) {
        setMessages((prev) => [...prev, message]);
      } else {
        if (message.sender_id !== me) {
          setUnread((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
          pushToast(message.sender_username, message.content || "Sent a file");
        }
      }
    }

    function handleTyping({ roomId, toUserId, userId, username }) {
      if (userId === userRef.current.id) return;
      const active = activeConversationRef.current;
      const relevant =
        (roomId && active?.type === "room" && active.id === roomId) ||
        (toUserId !== undefined && active?.type === "dm" && active.id === userId);
      if (!relevant) return;

      setTypingUsers((prev) => ({ ...prev, [userId]: username }));
      clearTimeout(typingTimers.current[userId]);
      typingTimers.current[userId] = setTimeout(() => {
        setTypingUsers((prev) => {
          const next = { ...prev };
          delete next[userId];
          return next;
        });
      }, TYPING_DISPLAY_TIMEOUT);
    }

    function handleStopTyping({ roomId, toUserId, userId }) {
      const active = activeConversationRef.current;
      const relevant =
        (roomId && active?.type === "room" && active.id === roomId) ||
        (toUserId !== undefined && active?.type === "dm" && active.id === userId);
      if (!relevant) return;
      clearTimeout(typingTimers.current[userId]);
      setTypingUsers((prev) => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
    }

    socket.on("online_users", handleOnlineUsers);
    socket.on("presence_update", handlePresenceUpdate);
    socket.on("room_message", handleRoomMessage);
    socket.on("private_message", handlePrivateMessage);
    socket.on("typing", handleTyping);
    socket.on("stop_typing", handleStopTyping);

    return () => {
      socket.off("online_users", handleOnlineUsers);
      socket.off("presence_update", handlePresenceUpdate);
      socket.off("room_message", handleRoomMessage);
      socket.off("private_message", handlePrivateMessage);
      socket.off("typing", handleTyping);
      socket.off("stop_typing", handleStopTyping);
    };
  }, [pushToast]);

  // --- Scroll to bottom whenever messages change --------------------------
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // --- Conversation selection ---------------------------------------------
  async function selectRoom(room, roomsList = rooms) {
    setActiveConversation({ type: "room", id: room.id, name: room.name });
    setTypingUsers({});
    setMobileSidebarOpen(false);
    setUnread((prev) => ({ ...prev, [`room:${room.id}`]: 0 }));

    const socket = getSocket();
    socket?.emit("join_room", room.id);

    if (!room.joined) {
      setRooms(roomsList.map((r) => (r.id === room.id ? { ...r, joined: true } : r)));
    }

    setLoadingMessages(true);
    try {
      const { data } = await api.get(`/rooms/${room.id}/messages`);
      setMessages(data.messages);
    } finally {
      setLoadingMessages(false);
    }
  }

  async function selectDm(otherUser) {
    setActiveConversation({
      type: "dm",
      id: otherUser.id,
      name: otherUser.username,
      avatarColor: otherUser.avatarColor,
    });
    setTypingUsers({});
    setMobileSidebarOpen(false);
    setUnread((prev) => ({ ...prev, [`dm:${otherUser.id}`]: 0 }));

    setLoadingMessages(true);
    try {
      const { data } = await api.get(`/messages/private/${otherUser.id}`);
      setMessages(data.messages);
    } finally {
      setLoadingMessages(false);
    }
  }

  async function handleCreateRoom(name) {
    const { data } = await api.post("/rooms", { name });
    const newRoom = { ...data.room, member_count: 1, joined: true };
    setRooms((prev) => [...prev, newRoom].sort((a, b) => a.name.localeCompare(b.name)));
    selectRoom(newRoom);
  }

  function handleSend({ content, fileUrl, fileName, fileType }) {
    const socket = getSocket();
    if (!socket || !activeConversation) return;

    if (activeConversation.type === "room") {
      socket.emit("send_room_message", {
        roomId: activeConversation.id,
        content,
        fileUrl,
        fileName,
        fileType,
      });
    } else {
      socket.emit("send_private_message", {
        toUserId: activeConversation.id,
        content,
        fileUrl,
        fileName,
        fileType,
      });
    }
  }

  function handleTypingStart() {
    const socket = getSocket();
    if (!socket || !activeConversation) return;
    if (activeConversation.type === "room") {
      socket.emit("typing", { roomId: activeConversation.id });
    } else {
      socket.emit("typing", { toUserId: activeConversation.id });
    }
  }

  function handleTypingStop() {
    const socket = getSocket();
    if (!socket || !activeConversation) return;
    if (activeConversation.type === "room") {
      socket.emit("stop_typing", { roomId: activeConversation.id });
    } else {
      socket.emit("stop_typing", { toUserId: activeConversation.id });
    }
  }

  const typingNames = Object.values(typingUsers);

  return (
    <div className="chat-shell">
      <Sidebar
        user={user}
        rooms={rooms}
        dmUsers={dmUsers}
        onlineUserIds={onlineUserIds}
        unread={unread}
        activeConversation={activeConversation}
        onSelectRoom={selectRoom}
        onSelectDm={selectDm}
        onCreateRoom={handleCreateRoom}
        onLogout={logout}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="chat-main">
        <div className="chat-header">
          <button
            className="icon-btn mobile-menu-btn"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          {activeConversation && (
            <div>
              <div className="chat-header-title">
                {activeConversation.type === "room" ? `#${activeConversation.name}` : activeConversation.name}
              </div>
              <div className="chat-header-sub">
                {activeConversation.type === "room"
                  ? "Shared room · messages are visible to all members"
                  : onlineUserIds.has(activeConversation.id)
                  ? "Online"
                  : "Offline"}
              </div>
            </div>
          )}
        </div>

        <div className="messages-scroll">
          {!activeConversation || loadingMessages ? (
            <div className="empty-conversation">
              <h3>{loadingMessages ? "Loading messages…" : "Select a conversation"}</h3>
              {!loadingMessages && <p>Pick a room or a person from the sidebar to start chatting.</p>}
            </div>
          ) : messages.length === 0 ? (
            <div className="empty-conversation">
              <h3>No messages yet</h3>
              <p>Say hello — messages arrive instantly for everyone here.</p>
            </div>
          ) : (
            messages.map((m, i) => {
              const prev = messages[i - 1];
              const isNewDay = !prev || !sameDay(prev.created_at, m.created_at);
              const showMeta =
                !prev || prev.sender_id !== m.sender_id || isNewDay;
              return (
                <div key={m.id}>
                  {isNewDay && <div className="day-divider">{formatDayLabel(m.created_at)}</div>}
                  <MessageRow message={m} isOwn={m.sender_id === user.id} showMeta={showMeta} />
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="typing-strip">
          {typingNames.length > 0 &&
            `${typingNames.join(", ")} ${typingNames.length === 1 ? "is" : "are"} typing…`}
        </div>

        {activeConversation && (
          <Composer onSend={handleSend} onTyping={handleTypingStart} onStopTyping={handleTypingStop} />
        )}
      </div>

      <ToastStack toasts={toasts} />
    </div>
  );
}
