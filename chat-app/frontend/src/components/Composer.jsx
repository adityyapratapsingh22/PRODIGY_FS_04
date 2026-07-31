import { useRef, useState } from "react";
import { Paperclip, SendHorizontal, X, Loader2 } from "lucide-react";
import api from "../api/api.js";

export default function Composer({ onSend, onTyping, onStopTyping }) {
  const [text, setText] = useState("");
  const [pendingFile, setPendingFile] = useState(null); // { fileUrl, fileName, fileType }
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const typingTimeout = useRef(null);
  const textareaRef = useRef(null);

  function handleChange(e) {
    setText(e.target.value);
    onTyping?.();
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => onStopTyping?.(), 1500);

    // auto-grow
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 140) + "px";
    }
  }

  async function handleFilePick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPendingFile(data);
    } catch (err) {
      alert(err.response?.data?.error || "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!text.trim() && !pendingFile) return;

    onSend({
      content: text.trim() || null,
      fileUrl: pendingFile?.fileUrl || null,
      fileName: pendingFile?.fileName || null,
      fileType: pendingFile?.fileType || null,
    });

    setText("");
    setPendingFile(null);
    onStopTyping?.();
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <div className="composer">
      {pendingFile && (
        <div className="pending-file">
          <Paperclip size={13} />
          {pendingFile.fileName}
          <button onClick={() => setPendingFile(null)} aria-label="Remove attachment">
            <X size={13} />
          </button>
        </div>
      )}
      <form className="composer-inner" onSubmit={handleSubmit}>
        <button
          type="button"
          className="attach-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label="Attach file"
        >
          {uploading ? <Loader2 size={18} className="spin" /> : <Paperclip size={18} />}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          hidden
          onChange={handleFilePick}
          accept="image/*,video/*,audio/*,application/pdf,text/plain"
        />
        <textarea
          ref={textareaRef}
          rows={1}
          placeholder="Message…"
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />
        <button
          type="submit"
          className="send-btn"
          disabled={!text.trim() && !pendingFile}
          aria-label="Send message"
        >
          <SendHorizontal size={17} />
        </button>
      </form>
    </div>
  );
}
