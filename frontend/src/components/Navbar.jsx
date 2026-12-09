import { ShieldCheck, MessageSquare, FolderKanban, BarChart3, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar({ activeTab, setActiveTab }) {
    const { user, logout } = useAuth();
    const isAdmin = user?.role === "admin";

    const navItems = [
        { id: "chat", label: "Knowledge Assistant", icon: MessageSquare },
        ...(isAdmin ? [{ id: "admin", label: "Knowledge Base", icon: FolderKanban }] : []),
        { id: "analytics", label: "RAG Audit Logs", icon: BarChart3 },
    ];

    return (
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm">
                        <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                        <span className="font-bold text-slate-900 text-sm sm:text-base block leading-tight">
                            Knowledge Intelligence Agent
                        </span>
                        <span className="text-xs text-slate-500 hidden sm:block">
                            Hybrid RAG &bull; Jev Guardrail &bull; Cited SOPs
                        </span>
                    </div>
                </div>

                <nav className="flex items-center gap-1.5">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition ${active
                                        ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </nav>

                <div className="flex items-center gap-3">
                    <div className="text-right hidden md:block">
                        <div className="text-xs font-semibold text-slate-800">{user?.full_name}</div>
                        <div className="text-[11px] text-slate-500">{user?.email}</div>
                    </div>
                    <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wide ${isAdmin
                                ? "bg-amber-100 text-amber-800 border border-amber-200"
                                : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                            }`}
                    >
                        {user?.role}
                    </span>
                    <button
                        onClick={logout}
                        title="Sign Out"
                        className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </header>
    );
}