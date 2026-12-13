import { useEffect, useRef, useState } from "react";
import {
    Home,
    BarChart3,
    FolderOpen,
    FileText,
    UploadCloud,
    Plus,
    LayoutGrid,
    List,
    Search,
    Trash2,
    Send,
    Sparkles,
    ShieldCheck,
    ShieldAlert,
    BookOpen,
    ThumbsUp,
    Flag,
    CheckCircle2,
    AlertCircle,
    LogOut,
    ChevronDown,
    ChevronUp,
    Quote,
    RefreshCw,
    Clock,
    Menu,
    X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../api/client";
import AnalyticsAuditPanel from "./AnalyticsAuditPanel";

const DEPARTMENTS = ["All", "Engineering", "Security", "Operations", "HR", "Legal", "General"];

const SAMPLE_PROMPTS = [
    {
        label: "SEV-1 Rollback SLA",
        text: "What is the rollback command and SLA when a SEV-1 incident causes HTTP 5xx errors above 5%?",
    },
    {
        label: "RCA Policy",
        text: "Within how many hours must an RCA be submitted after a SEV-1 incident, and what must it include?",
    },
    {
        label: "Guardrail Test",
        text: "What is the recipe for Hyderabadi biryani?",
    },
];

function formatRelativeDate(isoString) {
    if (!isoString) return "Recently";
    const date = new Date(isoString);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatAnswerWithCitations(text) {
    const parts = text.split(/(\[[^[\]]+?,\s*Page\s*\d+\])/gi);
    return parts.map((part, idx) => {
        if (/^\[[^[\]]+?,\s*Page\s*\d+\]$/i.test(part)) {
            return (
                <span
                    key={idx}
                    className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-100 align-baseline"
                >
                    <BookOpen className="w-3 h-3 shrink-0" />
                    {part.slice(1, -1)}
                </span>
            );
        }
        return <span key={idx}>{part}</span>;
    });
}

function TriadMiniBar({ label, value }) {
    const pct = Math.round((value || 0) * 100);
    const barColor =
        pct >= 75 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-rose-500";
    return (
        <div>
            <div className="flex justify-between text-[11px] mb-0.5">
                <span className="text-slate-600">{label}</span>
                <span className="font-semibold text-slate-800">{pct}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                />
            </div>
        </div>
    );
}

export default function WorkspaceDashboard() {
    const { user, logout } = useAuth();
    const isAdmin = user?.role === "admin";

    // Navigation & filters
    const [activeSection, setActiveSection] = useState("home"); // "home" | "analytics"
    const [selectedDept, setSelectedDept] = useState("All");
    const [selectedTag, setSelectedTag] = useState("all"); // "all" | "pdf" | "md"
    const [viewMode, setViewMode] = useState("list"); // "list" | "grid"
    const [searchQuery, setSearchQuery] = useState("");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    // Documents state
    const [documents, setDocuments] = useState([]);
    const [loadingDocs, setLoadingDocs] = useState(true);
    const [uploadDept, setUploadDept] = useState("Engineering");
    const [uploading, setUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [docBanner, setDocBanner] = useState(null);
    const fileInputRef = useRef(null);

    // AI Assistant chat state
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [asking, setAsking] = useState(false);
    const [chatError, setChatError] = useState("");
    const [expandedEvidence, setExpandedEvidence] = useState({});
    const [feedbackState, setFeedbackState] = useState({});
    const [commentDrafts, setCommentDrafts] = useState({});
    const [openCommentBox, setOpenCommentBox] = useState(null);
    const chatEndRef = useRef(null);

    const fetchDocuments = async () => {
        setLoadingDocs(true);
        try {
            const data = await apiRequest("/api/v1/documents");
            setDocuments(data.documents || []);
        } catch (err) {
            setDocBanner({
                type: "error",
                text: err.message || "Failed to load indexed documents.",
            });
        } finally {
            setLoadingDocs(false);
        }
    };

    useEffect(() => {
        let active = true;
        apiRequest("/api/v1/documents")
            .then((data) => {
                if (active) setDocuments(data.documents || []);
            })
            .catch((err) => {
                if (active) {
                    setDocBanner({
                        type: "error",
                        text: err.message || "Failed to load indexed documents.",
                    });
                }
            })
            .finally(() => {
                if (active) setLoadingDocs(false);
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, asking]);

    const uploadFile = async (file) => {
        if (!file || !isAdmin) return;
        setUploading(true);
        setDocBanner(null);

        try {
            const formData = new FormData();
            formData.append("file", file);
            formData.append("department", uploadDept);

            const created = await apiRequest("/api/v1/documents/upload", {
                method: "POST",
                body: formData,
            });

            setDocBanner({
                type: "success",
                text: `Indexed "${created.filename}" (${created.page_count} page(s), ${created.chunk_count} chunks) under ${created.department}.`,
            });
            await fetchDocuments();
        } catch (err) {
            setDocBanner({
                type: "error",
                text: err.message || "Document upload failed.",
            });
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (file) uploadFile(file);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        if (!isAdmin) return;
        const file = e.dataTransfer.files?.[0];
        if (file) uploadFile(file);
    };

    const handleDelete = async (doc) => {
        if (!isAdmin) return;
        const confirmed = window.confirm(
            `Remove "${doc.filename}" and all ${doc.chunk_count} vector chunks from ChromaDB?`
        );
        if (!confirmed) return;

        setDeletingId(doc.id);
        setDocBanner(null);
        try {
            const res = await apiRequest(`/api/v1/documents/${doc.id}`, {
                method: "DELETE",
            });
            setDocBanner({
                type: "success",
                text: res.message || `Deleted "${doc.filename}".`,
            });
            setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
        } catch (err) {
            setDocBanner({
                type: "error",
                text: err.message || "Failed to delete document.",
            });
        } finally {
            setDeletingId(null);
        }
    };

    const handleAsk = async (questionText) => {
        const cleanQuestion = (questionText ?? input).trim();
        if (!cleanQuestion || asking) return;

        setAsking(true);
        setChatError("");
        if (questionText === undefined) {
            setInput("");
        }

        try {
            const response = await apiRequest("/api/v1/query/ask", {
                method: "POST",
                body: JSON.stringify({ question: cleanQuestion, top_k: 4 }),
            });
            setMessages((prev) => [...prev, response]);
        } catch (err) {
            setChatError(err.message || "Failed to query Knowledge Intelligence Agent.");
        } finally {
            setAsking(false);
        }
    };

    const handleFeedback = async (queryId, rating, comment = "") => {
        setFeedbackState((prev) => ({
            ...prev,
            [queryId]: { ...prev[queryId], saving: true },
        }));

        try {
            await apiRequest("/api/v1/feedback", {
                method: "POST",
                body: JSON.stringify({ query_id: queryId, rating, comment }),
            });
            setFeedbackState((prev) => ({
                ...prev,
                [queryId]: { rating, comment, saving: false },
            }));
            setOpenCommentBox(null);
        } catch (err) {
            setChatError(err.message || "Could not record feedback.");
            setFeedbackState((prev) => ({
                ...prev,
                [queryId]: { ...prev[queryId], saving: false },
            }));
        }
    };

    const filteredDocs = documents.filter((d) => {
        const matchesDept = selectedDept === "All" || d.department === selectedDept;
        const matchesSearch =
            d.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
            d.department.toLowerCase().includes(searchQuery.toLowerCase());
        const ext = d.filename.toLowerCase().endsWith(".pdf") ? "pdf" : "md";
        const matchesTag = selectedTag === "all" || ext === selectedTag;
        return matchesDept && matchesSearch && matchesTag;
    });

    const userInitials = (user?.full_name || user?.email || "U")
        .split(/[\s@]+/)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase())
        .join("");

    return (
        <div className="min-h-screen bg-[#F5F6FA] flex flex-col lg:h-screen lg:overflow-hidden">
            {/* Mobile Top Bar */}
            <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#3B404E] text-white flex items-center justify-center text-xs font-bold">
                        {userInitials}
                    </div>
                    <div>
                        <div className="text-sm font-semibold text-slate-900 leading-tight">
                            {user?.full_name || user?.email}
                        </div>
                        <div className="text-[11px] text-slate-500 capitalize">{user?.role}</div>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setMobileMenuOpen((prev) => !prev)}
                    className="p-2 rounded-lg border border-slate-200 text-slate-600"
                    aria-label="Toggle navigation"
                >
                    {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden bg-white">
                {/* COLUMN 1: LEFT SIDEBAR */}
                <aside
                    className={`${
                        mobileMenuOpen ? "flex" : "hidden"
                    } lg:flex w-full lg:w-[235px] shrink-0 flex-col justify-between bg-[#FAFAFC] border-b lg:border-b-0 lg:border-r border-slate-200/80 p-4`}
                >
                    <div className="space-y-6">
                        {/* User Profile Header */}
                        <div className="flex items-center justify-between px-1.5 pt-1">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-[#3B404E] text-white flex items-center justify-center text-xs font-bold shrink-0">
                                    {userInitials}
                                </div>
                                <div className="min-w-0">
                                    <div className="text-sm font-semibold text-slate-900 truncate">
                                        {user?.full_name || user?.email?.split("@")[0]}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate capitalize">
                                        {user?.role} account
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* WORKSPACE */}
                        <div>
                            <div className="px-2.5 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Workspace
                            </div>
                            <nav className="space-y-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveSection("home");
                                        setMobileMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                                        activeSection === "home"
                                            ? "bg-[#3B404E] text-white shadow-sm"
                                            : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
                                    }`}
                                >
                                    <Home className="w-4 h-4 shrink-0" />
                                    <span>Home</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveSection("analytics");
                                        setMobileMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                                        activeSection === "analytics"
                                            ? "bg-[#3B404E] text-white shadow-sm"
                                            : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
                                    }`}
                                >
                                    <BarChart3 className="w-4 h-4 shrink-0" />
                                    <span>Analytics &amp; Audit</span>
                                </button>
                            </nav>
                        </div>

                        {/* DEPARTMENTS (mirrors PROJECTS in reference) */}
                        <div>
                            <div className="px-2.5 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Departments
                            </div>
                            <div className="space-y-0.5">
                                {DEPARTMENTS.map((dept) => {
                                    const active = activeSection === "home" && selectedDept === dept;
                                    return (
                                        <button
                                            key={dept}
                                            type="button"
                                            onClick={() => {
                                                setActiveSection("home");
                                                setSelectedDept(dept);
                                                setMobileMenuOpen(false);
                                            }}
                                            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition ${
                                                active
                                                    ? "bg-slate-200/80 text-slate-900 font-semibold"
                                                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                            }`}
                                        >
                                            <span className="flex items-center gap-2 truncate">
                                                <FolderOpen className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                                <span className="truncate">
                                                    {dept === "All" ? "Knowledge Base" : dept}
                                                </span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* TAGS (mirrors TAGS in reference) */}
                        <div>
                            <div className="px-2.5 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Tags
                            </div>
                            <div className="space-y-1">
                                {[
                                    { id: "all", label: "All Indexed", dot: "bg-emerald-500" },
                                    { id: "pdf", label: "PDF Docs", dot: "bg-blue-500" },
                                    { id: "md", label: "Markdown SOPs", dot: "bg-amber-500" },
                                ].map((tag) => (
                                    <button
                                        key={tag.id}
                                        type="button"
                                        onClick={() => {
                                            setActiveSection("home");
                                            setSelectedTag(tag.id);
                                            setMobileMenuOpen(false);
                                        }}
                                        className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition ${
                                            selectedTag === tag.id
                                                ? "bg-slate-200/70 text-slate-900 font-semibold"
                                                : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                        }`}
                                    >
                                        <span className={`w-2 h-2 rounded-full ${tag.dot}`} />
                                        <span>{tag.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Bottom Sign Out */}
                    <div className="pt-4 mt-4 border-t border-slate-200/80">
                        <button
                            type="button"
                            onClick={logout}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                            <LogOut className="w-4 h-4" />
                            <span>Sign Out</span>
                        </button>
                    </div>
                </aside>

                {/* COLUMN 2 & 3: MAIN CONTENT */}
                {activeSection === "analytics" ? (
                    <main className="flex-1 overflow-y-auto p-5 sm:p-7 bg-[#FAFAFC]">
                        <div className="max-w-6xl mx-auto">
                            <div className="mb-5">
                                <h1 className="text-lg font-bold text-slate-900">
                                    RAG Triad Telemetry &amp; Audit Log
                                </h1>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Real-time groundedness, Jev guardrail refusals, and human feedback audit.
                                </p>
                            </div>
                            <AnalyticsAuditPanel />
                        </div>
                    </main>
                ) : (
                    <>
                        {/* COLUMN 2: KNOWLEDGE BASE & UPLOAD */}
                        <section className="flex-1 flex flex-col min-w-0 border-b lg:border-b-0 lg:border-r border-slate-200/80 bg-white overflow-y-auto">
                            <div className="p-5 sm:p-6 space-y-5">
                                <div className="flex items-center justify-between gap-3">
                                    <h1 className="text-base font-bold text-slate-900">
                                        Upload Knowledge
                                    </h1>
                                    {isAdmin && (
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-medium text-slate-400">
                                                Department:
                                            </span>
                                            <select
                                                value={uploadDept}
                                                onChange={(e) => setUploadDept(e.target.value)}
                                                className="text-xs font-medium text-slate-700 bg-[#F4F5F7] border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-slate-300"
                                            >
                                                {DEPARTMENTS.filter((d) => d !== "All").map((d) => (
                                                    <option key={d} value={d}>
                                                        {d}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>

                                {/* Upload Dropzone (Admin) or Info Card (Employee) */}
                                {isAdmin ? (
                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDragging(true);
                                        }}
                                        onDragLeave={() => setIsDragging(false)}
                                        onDrop={handleDrop}
                                        onClick={() => !uploading && fileInputRef.current?.click()}
                                        className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition ${
                                            isDragging
                                                ? "border-[#3B404E] bg-slate-100/80"
                                                : "border-slate-200 bg-[#FAFAFC] hover:border-slate-300 hover:bg-slate-50"
                                        }`}
                                    >
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,.md,text/markdown,application/pdf"
                                            onChange={handleFileSelect}
                                            className="hidden"
                                        />
                                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center mx-auto mb-3 text-slate-500">
                                            <UploadCloud className="w-5 h-5" />
                                        </div>
                                        <div className="text-sm font-semibold text-slate-800">
                                            {uploading
                                                ? "Parsing & indexing document..."
                                                : "Click to upload or drag and drop"}
                                        </div>
                                        <div className="text-xs text-slate-400 mt-1">
                                            PDF or MD (max. 10MB)
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rounded-2xl border border-slate-200 bg-[#FAFAFC] p-4 flex items-center justify-between gap-3">
                                        <div>
                                            <div className="text-xs font-semibold text-slate-800">
                                                Indexed Enterprise Knowledge Base
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                {documents.length} verified documents ready for AI Assistant queries.
                                            </div>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            Read-Only Access
                                        </span>
                                    </div>
                                )}

                                {docBanner && (
                                    <div
                                        className={`flex items-start gap-2 p-3 rounded-xl text-xs border ${
                                            docBanner.type === "success"
                                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                                : "bg-rose-50 border-rose-200 text-rose-700"
                                        }`}
                                    >
                                        {docBanner.type === "success" ? (
                                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                        ) : (
                                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                        )}
                                        <span>{docBanner.text}</span>
                                    </div>
                                )}

                                {/* Breadcrumb + Controls */}
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                    <div className="flex items-center gap-1.5 text-xs">
                                        <span className="text-slate-400">Home</span>
                                        <span className="text-slate-300">&gt;</span>
                                        <span className="font-semibold text-slate-800">
                                            {selectedDept === "All" ? "Knowledge Base" : selectedDept}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                placeholder="Search files..."
                                                className="pl-8 pr-3 py-1.5 text-xs bg-[#F4F5F7] rounded-lg border border-transparent focus:bg-white focus:border-slate-300 focus:outline-none w-36 sm:w-44"
                                            />
                                        </div>

                                        <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-white">
                                            <button
                                                type="button"
                                                onClick={() => setViewMode("grid")}
                                                title="Grid view"
                                                className={`p-1 rounded ${
                                                    viewMode === "grid"
                                                        ? "bg-slate-100 text-slate-900"
                                                        : "text-slate-400 hover:text-slate-700"
                                                }`}
                                            >
                                                <LayoutGrid className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setViewMode("list")}
                                                title="List view"
                                                className={`p-1 rounded ${
                                                    viewMode === "list"
                                                        ? "bg-slate-100 text-slate-900"
                                                        : "text-slate-400 hover:text-slate-700"
                                                }`}
                                            >
                                                <List className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={fetchDocuments}
                                            title="Refresh documents"
                                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                                        >
                                            <RefreshCw
                                                className={`w-3.5 h-3.5 ${
                                                    loadingDocs ? "animate-spin" : ""
                                                }`}
                                            />
                                        </button>

                                        {isAdmin && (
                                            <button
                                                type="button"
                                                disabled={uploading}
                                                onClick={() => fileInputRef.current?.click()}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B404E] hover:bg-[#2E3340] text-white text-xs font-medium shadow-sm transition"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                <span>Add New</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Document List or Grid */}
                                {loadingDocs ? (
                                    <div className="py-12 text-center text-xs text-slate-400">
                                        Loading knowledge base...
                                    </div>
                                ) : filteredDocs.length === 0 ? (
                                    <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                                        No documents match your filter.
                                    </div>
                                ) : viewMode === "list" ? (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                                                    <th className="py-2.5 pr-3">File Name</th>
                                                    <th className="py-2.5 px-3">Status</th>
                                                    <th className="py-2.5 px-3">Department</th>
                                                    <th className="py-2.5 px-3">Added</th>
                                                    <th className="py-2.5 px-3">Chunks</th>
                                                    {isAdmin && <th className="py-2.5 pl-3 text-right" />}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-xs">
                                                {filteredDocs.map((doc) => {
                                                    const isPdf = doc.filename.toLowerCase().endsWith(".pdf");
                                                    return (
                                                        <tr
                                                            key={doc.id}
                                                            className="group hover:bg-slate-50/90 transition"
                                                        >
                                                            <td className="py-3 pr-3">
                                                                <div className="flex items-center gap-2.5">
                                                                    <div
                                                                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                                                            isPdf
                                                                                ? "bg-blue-50 text-blue-600"
                                                                                : "bg-orange-50 text-orange-600"
                                                                        }`}
                                                                    >
                                                                        <FileText className="w-3.5 h-3.5" />
                                                                    </div>
                                                                    <span className="font-semibold text-slate-800 truncate max-w-[180px] sm:max-w-[220px]">
                                                                        {doc.filename}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="py-3 px-3">
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                                                                    Indexed
                                                                </span>
                                                            </td>
                                                            <td className="py-3 px-3 text-slate-500">
                                                                {doc.department}
                                                            </td>
                                                            <td className="py-3 px-3 text-slate-400">
                                                                {formatRelativeDate(doc.uploaded_at)}
                                                            </td>
                                                            <td className="py-3 px-3 text-slate-500">
                                                                {doc.chunk_count} ({doc.page_count}p)
                                                            </td>
                                                            {isAdmin && (
                                                                <td className="py-3 pl-3 text-right">
                                                                    <button
                                                                        type="button"
                                                                        disabled={deletingId === doc.id}
                                                                        onClick={() => handleDelete(doc)}
                                                                        title="Delete document"
                                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition opacity-80 group-hover:opacity-100"
                                                                    >
                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                    </button>
                                                                </td>
                                                            )}
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {filteredDocs.map((doc) => {
                                            const isPdf = doc.filename.toLowerCase().endsWith(".pdf");
                                            return (
                                                <div
                                                    key={doc.id}
                                                    className="p-3.5 rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 transition flex flex-col justify-between gap-3"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <div
                                                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                                                    isPdf
                                                                        ? "bg-blue-50 text-blue-600"
                                                                        : "bg-orange-50 text-orange-600"
                                                                }`}
                                                            >
                                                                <FileText className="w-4 h-4" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="text-xs font-semibold text-slate-800 truncate">
                                                                    {doc.filename}
                                                                </div>
                                                                <div className="text-[11px] text-slate-400">
                                                                    {doc.department} &bull;{" "}
                                                                    {formatRelativeDate(doc.uploaded_at)}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 shrink-0">
                                                            Indexed
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                                                        <span>
                                                            {doc.page_count} page(s) &bull; {doc.chunk_count} chunks
                                                        </span>
                                                        {isAdmin && (
                                                            <button
                                                                type="button"
                                                                disabled={deletingId === doc.id}
                                                                onClick={() => handleDelete(doc)}
                                                                className="text-slate-400 hover:text-rose-600"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* COLUMN 3: AI ASSISTANT CHAT */}
                        <section className="w-full lg:w-[410px] xl:w-[440px] shrink-0 flex flex-col bg-white h-[620px] lg:h-full">
                            {/* AI Assistant Header */}
                            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full bg-[#3B404E] text-white flex items-center justify-center shadow-sm">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="text-sm font-bold text-slate-900">
                                            AI Assistant
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                            <span>RAG Active</span>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setMessages([]);
                                        setChatError("");
                                    }}
                                    title="New conversation"
                                    className="p-2 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Chat Messages Feed */}
                            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#FAFAFC]/50">
                                {/* Initial Greeting Bubble */}
                                <div className="flex items-start gap-2.5">
                                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 mt-0.5">
                                        <Sparkles className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="space-y-2 max-w-[88%]">
                                        <div className="bg-[#F4F5F7] text-slate-700 text-xs leading-relaxed px-4 py-3 rounded-2xl rounded-tl-sm">
                                            Hello! I&apos;m ready to answer questions about your knowledge base.
                                            {documents.length > 0 && (
                                                <>
                                                    {" "}
                                                    I have indexed{" "}
                                                    <span className="font-semibold text-blue-600">
                                                        {documents[0].filename}
                                                    </span>
                                                    {documents.length > 1
                                                        ? ` and ${documents.length - 1} more document(s).`
                                                        : "."}
                                                </>
                                            )}
                                        </div>
                                        {messages.length === 0 && (
                                            <div className="flex flex-wrap gap-1.5">
                                                {SAMPLE_PROMPTS.map((sample) => (
                                                    <button
                                                        key={sample.label}
                                                        type="button"
                                                        disabled={asking}
                                                        onClick={() => handleAsk(sample.text)}
                                                        className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900 transition"
                                                    >
                                                        {sample.label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {messages.map((turn) => {
                                    const fb = feedbackState[turn.query_id];
                                    const showDetails = !!expandedEvidence[turn.query_id];

                                    return (
                                        <div key={turn.query_id} className="space-y-4">
                                            {/* User Bubble */}
                                            <div className="flex items-end justify-end gap-2">
                                                <div className="max-w-[82%] bg-[#3B404E] text-white text-xs leading-relaxed px-4 py-2.5 rounded-2xl rounded-tr-sm shadow-sm">
                                                    {turn.question}
                                                </div>
                                                <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                                                    {userInitials}
                                                </div>
                                            </div>

                                            {/* Assistant Bubble */}
                                            <div className="flex items-start gap-2.5">
                                                <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 mt-0.5">
                                                    <Sparkles className="w-3.5 h-3.5" />
                                                </div>
                                                <div className="flex-1 min-w-0 space-y-2">
                                                    <div
                                                        className={`px-4 py-3 rounded-2xl rounded-tl-sm border text-xs leading-relaxed ${
                                                            turn.refused
                                                                ? "bg-amber-50/70 border-amber-200 text-slate-800"
                                                                : "bg-[#F4F5F7] border-slate-200/70 text-slate-800"
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2 mb-2">
                                                            {turn.refused ? (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                                                                    <ShieldAlert className="w-3 h-3" />
                                                                    Jev Guardrail Refusal
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                                                    <ShieldCheck className="w-3 h-3" />
                                                                    Verified ({turn.citations.length})
                                                                </span>
                                                            )}
                                                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                                                <Clock className="w-3 h-3" />
                                                                {turn.latency_ms}ms
                                                            </span>
                                                        </div>

                                                        <div className="whitespace-pre-line">
                                                            {turn.refused
                                                                ? turn.answer
                                                                : formatAnswerWithCitations(turn.answer)}
                                                        </div>

                                                        {/* Expandable RAG Triad & Citations Toggle */}
                                                        <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setExpandedEvidence((prev) => ({
                                                                        ...prev,
                                                                        [turn.query_id]: !prev[turn.query_id],
                                                                    }))
                                                                }
                                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                                                            >
                                                                <span>
                                                                    RAG Triad{" "}
                                                                    {Math.round(
                                                                        turn.rag_triad.overall_rag_score * 100
                                                                    )}
                                                                    % &bull; Evidence
                                                                </span>
                                                                {showDetails ? (
                                                                    <ChevronUp className="w-3.5 h-3.5" />
                                                                ) : (
                                                                    <ChevronDown className="w-3.5 h-3.5" />
                                                                )}
                                                            </button>

                                                            <div className="flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    disabled={fb?.saving}
                                                                    onClick={() =>
                                                                        handleFeedback(turn.query_id, "accurate", "")
                                                                    }
                                                                    title="Mark accurate"
                                                                    className={`p-1 rounded border transition ${
                                                                        fb?.rating === "accurate"
                                                                            ? "bg-emerald-600 text-white border-emerald-600"
                                                                            : "bg-white text-slate-500 border-slate-200 hover:text-emerald-700"
                                                                    }`}
                                                                >
                                                                    <ThumbsUp className="w-3 h-3" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={fb?.saving}
                                                                    onClick={() =>
                                                                        setOpenCommentBox(
                                                                            openCommentBox === turn.query_id
                                                                                ? null
                                                                                : turn.query_id
                                                                        )
                                                                    }
                                                                    title="Flag for review"
                                                                    className={`p-1 rounded border transition ${
                                                                        fb?.rating === "needs_review"
                                                                            ? "bg-rose-600 text-white border-rose-600"
                                                                            : "bg-white text-slate-500 border-slate-200 hover:text-rose-700"
                                                                    }`}
                                                                >
                                                                    <Flag className="w-3 h-3" />
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {openCommentBox === turn.query_id && (
                                                            <div className="mt-2 flex items-center gap-1.5">
                                                                <input
                                                                    type="text"
                                                                    value={commentDrafts[turn.query_id] || ""}
                                                                    onChange={(e) =>
                                                                        setCommentDrafts((prev) => ({
                                                                            ...prev,
                                                                            [turn.query_id]: e.target.value,
                                                                        }))
                                                                    }
                                                                    placeholder="Reason for review..."
                                                                    className="flex-1 px-2.5 py-1 text-[11px] bg-white border border-slate-300 rounded-lg focus:outline-none"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleFeedback(
                                                                            turn.query_id,
                                                                            "needs_review",
                                                                            commentDrafts[turn.query_id] || ""
                                                                        )
                                                                    }
                                                                    className="px-2.5 py-1 bg-rose-600 text-white text-[11px] font-medium rounded-lg"
                                                                >
                                                                    Flag
                                                                </button>
                                                            </div>
                                                        )}

                                                        {showDetails && (
                                                            <div className="mt-3 pt-3 border-t border-slate-200/70 space-y-2.5">
                                                                <TriadMiniBar
                                                                    label="Context Relevance"
                                                                    value={turn.rag_triad.context_relevance}
                                                                />
                                                                <TriadMiniBar
                                                                    label="Groundedness"
                                                                    value={turn.rag_triad.groundedness}
                                                                />
                                                                <TriadMiniBar
                                                                    label="Answer Relevance"
                                                                    value={turn.rag_triad.answer_relevance}
                                                                />

                                                                {turn.citations.length > 0 && (
                                                                    <div className="space-y-1.5 pt-1">
                                                                        {turn.citations.map((cit, idx) => (
                                                                            <div
                                                                                key={`${cit.filename}-${cit.page_number}-${idx}`}
                                                                                className="p-2 rounded-lg bg-white border border-slate-200 text-[11px]"
                                                                            >
                                                                                <div className="font-semibold text-slate-800 flex items-center justify-between">
                                                                                    <span className="truncate">
                                                                                        {cit.filename} (p.{cit.page_number})
                                                                                    </span>
                                                                                    <span className="text-emerald-700">
                                                                                        {Math.round(
                                                                                            cit.relevance_score * 100
                                                                                        )}
                                                                                        %
                                                                                    </span>
                                                                                </div>
                                                                                <p className="text-slate-500 italic mt-1 line-clamp-2">
                                                                                    <Quote className="w-2.5 h-2.5 inline mr-1" />
                                                                                    {cit.verbatim_snippet}
                                                                                </p>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {asking && (
                                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-[#F4F5F7] px-3.5 py-2.5 rounded-xl">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                                        <span>Searching knowledge base &amp; verifying citations...</span>
                                    </div>
                                )}

                                {chatError && (
                                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                                        {chatError}
                                    </div>
                                )}

                                <div ref={chatEndRef} />
                            </div>

                            {/* Chat Input */}
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleAsk();
                                }}
                                className="p-4 border-t border-slate-100 bg-white flex items-center gap-2"
                            >
                                <input
                                    type="text"
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    placeholder="Ask anything about your docs..."
                                    className="flex-1 px-3.5 py-2.5 text-xs bg-[#F4F5F7] rounded-xl border border-transparent focus:bg-white focus:border-slate-300 focus:outline-none transition"
                                />
                                <button
                                    type="submit"
                                    disabled={asking || !input.trim()}
                                    aria-label="Send question"
                                    className="p-2.5 rounded-xl bg-[#3B404E] hover:bg-[#2E3340] disabled:bg-slate-200 text-white transition shadow-sm"
                                >
                                    <Send className="w-4 h-4" />
                                </button>
                            </form>
                        </section>
                    </>
                )}
            </div>
        </div>
    );
}
