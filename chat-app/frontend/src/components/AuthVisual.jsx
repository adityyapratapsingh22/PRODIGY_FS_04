export default function AuthVisual() {
  return (
    <div className="auth-visual">
      <div className="auth-visual-eyebrow">
        <span className="dot" /> Live connection
      </div>

      <div className="auth-visual-copy">
        <h1>
          Every message,
          <br />
          the instant it's sent.
        </h1>
        <p>
          Signal Room keeps rooms and direct messages moving in real time —
          typing indicators, presence, and file sharing included.
        </p>
      </div>

      <div className="pulse-rings" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>

      <div className="auth-visual-footer">
        <div>
          <strong>WebSocket</strong>
          transport
        </div>
        <div>
          <strong>&lt;50ms</strong>
          local latency
        </div>
        <div>
          <strong>∞</strong>
          rooms &amp; DMs
        </div>
      </div>
    </div>
  );
}
