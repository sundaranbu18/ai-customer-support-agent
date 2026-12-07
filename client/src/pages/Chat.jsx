import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import Sidebar from "../components/Sidebar.jsx";
import MessageBubble from "../components/MessageBubble.jsx";
import TypingIndicator from "../components/TypingIndicator.jsx";
import ChatInput from "../components/ChatInput.jsx";

const SUGGESTIONS = [
  "I forgot my password, how do I reset it?",
  "Where is my order?",
  "How do I request a refund?",
  "How can I update my billing details?",
];

export default function Chat() {
  const { user, logout } = useAuth();
  const { conversationId } = useParams();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const bottomRef = useRef(null);
  // set when /send creates a new conversation, so we don't refetch what we already have
  const justCreatedRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get("/chat/history");
      setConversations(res.data.conversations);
    } catch (err) {
      setError(errorMessage(err, "Could not load conversations"));
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load messages when the URL's conversation changes
  useEffect(() => {
    setError("");
    if (!conversationId) {
      setMessages([]);
      return;
    }
    if (justCreatedRef.current === conversationId) {
      justCreatedRef.current = null;
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    api
      .get("/chat/history", { params: { conversationId } })
      .then((res) => !cancelled && setMessages(res.data.messages))
      .catch((err) => {
        if (cancelled) return;
        if (err.response?.status === 404) navigate("/", { replace: true });
        else setError(errorMessage(err, "Could not load messages"));
      })
      .finally(() => !cancelled && setLoadingMessages(false));
    return () => {
      cancelled = true;
    };
  }, [conversationId, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function handleSend(text) {
    setError("");
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [...prev, { _id: tempId, role: "user", content: text }]);
    setSending(true);
    try {
      const res = await api.post("/chat/send", { message: text, conversationId });
      const { conversationId: newId, conversation, userMessage, reply } = res.data;
      setMessages((prev) => [...prev.filter((m) => m._id !== tempId), userMessage, reply]);
      setConversations((prev) => [conversation, ...prev.filter((c) => c._id !== newId)]);
      if (newId !== conversationId) {
        justCreatedRef.current = newId;
        navigate(`/c/${newId}`, { replace: !conversationId });
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setError(errorMessage(err, "Failed to send message"));
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this conversation?")) return;
    try {
      await api.delete(`/chat/history/${id}`);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (id === conversationId) navigate("/");
    } catch (err) {
      setError(errorMessage(err, "Could not delete conversation"));
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const activeTitle = conversations.find((c) => c._id === conversationId)?.title;
  const isEmpty = !conversationId && messages.length === 0;

  return (
    <div className="flex h-full">
      <Sidebar
        conversations={conversations}
        activeId={conversationId}
        loading={loadingList}
        user={user}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelect={(id) => {
          setSidebarOpen(false);
          navigate(`/c/${id}`);
        }}
        onNew={() => {
          setSidebarOpen(false);
          navigate("/");
        }}
        onDelete={handleDelete}
        onLogout={handleLogout}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <button
            className="rounded-lg p-1.5 hover:bg-slate-100 md:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-900">
              {activeTitle || "New conversation"}
            </h1>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> AI support assistant · online
            </p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
            {isEmpty && (
              <div className="mt-10 text-center">
                <h2 className="text-xl font-semibold text-slate-900">
                  Hi{user?.name ? ` ${user.name}` : ""}! How can we help today?
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Ask about your account, orders, billing, or anything else.
                </p>
                <div className="mx-auto mt-6 grid max-w-xl gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSend(s)}
                      disabled={sending}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loadingMessages && (
              <p className="text-center text-sm text-slate-400">Loading messages…</p>
            )}

            {messages.map((m) => (
              <MessageBubble key={m._id} message={m} />
            ))}

            {sending && <TypingIndicator />}

            {error && (
              <div role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
                {error}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        <div className="border-t border-slate-200 bg-white px-4 py-3">
          <ChatInput onSend={handleSend} disabled={sending} />
          <p className="mt-2 text-center text-xs text-slate-400">
            AI responses may be inaccurate. Never share passwords or card numbers.
          </p>
        </div>
      </main>
    </div>
  );
}
