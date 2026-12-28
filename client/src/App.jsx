import { useEffect, useState } from "react";
import { getHealth } from "./services/api";
import "./App.css";

function App() {
  const [status, setStatus] = useState("checking");
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");

  async function checkBackend() {
    setStatus("checking");
    setError("");

    try {
      const response = await getHealth();

      setHealth(response);
      setStatus("connected");
    } catch (err) {
      setError(err.message);
      setStatus("disconnected");
    }
  }

  useEffect(() => {
    checkBackend();
  }, []);

  return (
    <main className="app">
      <section className="connection-card">
        <div className="brand">
          <span className="brand-icon">ر</span>
          <span>Rafeeq</span>
        </div>

        <p className="eyebrow">CONSISTENCY OVER PERFECTION</p>

        <h1>Building better habits, one day at a time.</h1>

        <p className="description">
          Your journey towards consistent ibadah starts here.
        </p>

        <div className={`status status-${status}`}>
          <span className="status-indicator" />

          {status === "checking" && "Connecting to Rafeeq API..."}
          {status === "connected" && "Backend connected successfully"}
          {status === "disconnected" && "Backend connection failed"}
        </div>

        {status === "connected" && (
          <div className="api-details">
            <p>
              <strong>Service:</strong> {health.data.service}
            </p>

            <p>
              <strong>Status:</strong> {health.data.status}
            </p>

            <p>
              <strong>Message:</strong> {health.message}
            </p>
          </div>
        )}

        {status === "disconnected" && <p className="error-message">{error}</p>}

        <button
          className="retry-button"
          onClick={checkBackend}
          disabled={status === "checking"}
        >
          {status === "checking" ? "Connecting..." : "Test Connection"}
        </button>

        <footer>Rafeeq &copy; 2026 — Built with purpose.</footer>
      </section>
    </main>
  );
}

export default App;
