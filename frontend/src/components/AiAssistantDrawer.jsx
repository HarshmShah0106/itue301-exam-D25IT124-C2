import { useState } from "react";
import { Bot, Loader2, Send, Trash2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiPost } from "../services/api";

const SUGGESTED_QUESTIONS = [
  "Show me available dermatologists.",
  "Which doctors charge less than ₹800?",
  "How can I reschedule my appointment?",
  "What does checked-in mean?",
];

export default function AiAssistantDrawer() {
  const { user, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([]);

  if (!user) return null;

  async function sendQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg = { role: "user", text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await apiPost(
        "/ai/assistant",
        { message: trimmed },
        { token }
      );
      const data = res?.data;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data?.reply || "AI assistant is currently unavailable.",
          doctors: data?.verifiedDoctors || [],
          disclaimer: data?.disclaimer,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            err?.message ||
            "AI assistant is currently unavailable. Please try again later.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-fab-btn"
          onClick={() => setOpen(true)}
          aria-label="Open MediSlot AI Assistant"
        >
          <Bot size={20} />
          <span>AI Assistant</span>
        </button>
      )}

      {open && (
        <aside
          className="ai-drawer"
          role="dialog"
          aria-label="MediSlot AI Assistant"
        >
          <div className="ai-drawer-header">
            <div className="detail-with-icon">
              <Bot size={18} />
              <strong>MediSlot AI Assistant</strong>
            </div>
            <div className="header-actions-group">
              {messages.length > 0 && (
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setMessages([])}
                  aria-label="Clear conversation"
                  title="Clear conversation"
                >
                  <Trash2 size={15} />
                </button>
              )}
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close AI Assistant"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="ai-disclaimer">
            MediSlot AI assists with appointment scheduling and navigation. It
            does not provide medical diagnoses or treatment advice.
          </div>

          <div className="ai-messages">
            {messages.length === 0 && (
              <div className="ai-suggestions">
                <p className="ai-suggestions-title">Try asking:</p>
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ai-suggestion-chip"
                    onClick={() => sendQuestion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, idx) => (
              <div key={idx} className={`ai-msg ai-msg-${m.role}`}>
                <p>{m.text}</p>
                {Array.isArray(m.doctors) && m.doctors.length > 0 && (
                  <div className="ai-doctor-chips">
                    {m.doctors.map((d) => (
                      <div key={d._id} className="ai-doc-chip">
                        <strong>{d.name}</strong> · {d.specialization} · ₹
                        {d.consultationFee} (
                        {d.isAvailable ? "Available" : "Unavailable"})
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="ai-msg ai-msg-assistant">
                <Loader2 size={15} className="spin" /> Thinking…
              </div>
            )}
          </div>

          <form
            className="ai-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
          >
            <input
              type="text"
              className="discovery-input"
              placeholder="Ask about doctors, fees, or booking…"
              maxLength={400}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn-primary btn-sm"
              disabled={!input.trim() || loading}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
