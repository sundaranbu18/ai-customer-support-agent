import { ChatIcon } from "./AuthLayout.jsx";

export default function Sidebar({
  conversations,
  activeId,
  loading,
  user,
  onSelect,
  onNew,
  onDelete,
  onLogout,
  open,
  onClose,
}) {
  return (
    <>
      {/* mobile backdrop */}
      {open && (
        <div className="fixed inset-0 z-20 bg-slate-900/40 md:hidden" onClick={onClose} />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col bg-slate-900 text-slate-100 transition-transform md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-2 px-4 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500">
            <ChatIcon className="h-5 w-5" />
          </div>
          <span className="font-semibold">SupportBot</span>
        </div>

        <div className="px-3">
          <button
            onClick={onNew}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium hover:bg-slate-800"
          >
            <span className="text-lg leading-none">+</span> New chat
          </button>
        </div>

        <div className="mt-4 px-4 text-xs font-medium uppercase tracking-wide text-slate-400">
          Past conversations
        </div>
        <nav className="mt-2 flex-1 overflow-y-auto px-2 pb-2">
          {loading && <p className="px-2 py-2 text-sm text-slate-400">Loading…</p>}
          {!loading && conversations.length === 0 && (
            <p className="px-2 py-2 text-sm text-slate-400">No conversations yet.</p>
          )}
          {conversations.map((c) => (
            <div
              key={c._id}
              className={`group flex items-center rounded-lg ${
                c._id === activeId ? "bg-slate-800" : "hover:bg-slate-800/60"
              }`}
            >
              <button
                onClick={() => onSelect(c._id)}
                className="min-w-0 flex-1 px-3 py-2 text-left"
                title={c.title}
              >
                <div className="truncate text-sm">{c.title}</div>
                <div className="text-xs text-slate-500">
                  {new Date(c.updatedAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </button>
              <button
                onClick={() => onDelete(c._id)}
                className="mr-1 rounded p-1.5 text-slate-500 opacity-0 hover:bg-slate-700 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                aria-label="Delete conversation"
                title="Delete"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" d="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                </svg>
              </button>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-sm font-medium uppercase">
              {(user?.name || user?.email || "?")[0]}
            </div>
            <div className="min-w-0 flex-1">
              {user?.name && <div className="truncate text-sm">{user.name}</div>}
              <div className="truncate text-xs text-slate-400">{user?.email}</div>
            </div>
            <button
              onClick={onLogout}
              className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              Log out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
