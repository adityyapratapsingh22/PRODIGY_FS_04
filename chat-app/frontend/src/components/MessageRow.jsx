import { FileText, Download } from "lucide-react";
import { initials, formatTime } from "../utils.js";
import { API_URL } from "../api/api.js";

function FileAttachment({ fileUrl, fileName, fileType }) {
  const fullUrl = `${API_URL}${fileUrl}`;

  if (fileType?.startsWith("image/")) {
    return (
      <a href={fullUrl} target="_blank" rel="noreferrer" className="msg-file">
        <img src={fullUrl} alt={fileName || "Shared image"} />
      </a>
    );
  }

  if (fileType?.startsWith("video/")) {
    return (
      <div className="msg-file">
        <video src={fullUrl} controls />
      </div>
    );
  }

  return (
    <a href={fullUrl} target="_blank" rel="noreferrer" className="msg-file-chip">
      <FileText size={16} />
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {fileName || "Attachment"}
      </span>
      <Download size={14} style={{ marginLeft: "auto", flexShrink: 0 }} />
    </a>
  );
}

export default function MessageRow({ message, isOwn, showMeta }) {
  return (
    <div className={`msg-row ${isOwn ? "own" : "other"}`}>
      {showMeta ? (
        <div className="msg-avatar" style={{ background: message.sender_avatar_color || "#5B8DEF" }}>
          {initials(message.sender_username || "?")}
        </div>
      ) : (
        <div style={{ width: 32, flexShrink: 0 }} />
      )}
      <div className="msg-body">
        {showMeta && (
          <div className="msg-meta">
            <span className="msg-author">{isOwn ? "You" : message.sender_username}</span>
            <span className="msg-time">{formatTime(message.created_at)}</span>
          </div>
        )}
        {message.content && <div className="msg-text">{message.content}</div>}
        {message.file_url && (
          <FileAttachment
            fileUrl={message.file_url}
            fileName={message.file_name}
            fileType={message.file_type}
          />
        )}
      </div>
    </div>
  );
}
