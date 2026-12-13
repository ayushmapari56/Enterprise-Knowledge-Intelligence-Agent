import { useEffect, useRef, useState } from "react";
import {
    LayoutDashboard,
    BookOpen,
    Sparkles,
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
    ShieldCheck,
    ShieldAlert,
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
    Layers,
    Activity,
    Gauge,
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
                    className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded text-xs font-semibold text-[#B8541E] bg-orange-50/80 border border-orange-200/80 align-baseline"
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
    const [activeSection, setActiveSection] = useState("dashboard"); // "dashboard" | "knowledge" | "assistant" | "analytics"
    const [selectedDept, setSelectedDept] = useState("All");
    const [viewMode, setViewMode] = useState("list"); // "list" | "grid"
    const [searchQuery, setSearchQuery] = useState("");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    // Documents & summary KPI state
    const [documents, setDocuments] = useState([]);
    const [loadingDocs, setLoadingDocs] = useState(true);
    const [analyticsSummary, setAnalyticsSummary] = useState(null);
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

    const refreshAllData = async () => {
        setLoadingDocs(true);
        try {
            const [docData, analyticsData] = await Promise.all([
                apiRequest("/api/v1/documents"),
                apiRequest("/api/v1/analytics/history?limit=10").catch(() => null),
            ]);
            setDocuments(docData.documents || []);
            if (analyticsData?.summary) {
                setAnalyticsSummary(analyticsData.summary);
            }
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
        Promise.all([
            apiRequest("/api/v1/documents"),
            apiRequest("/api/v1/analytics/history?limit=10").catch(() => null),
        ])
            .then(([docData, analyticsData]) => {
                if (!active) return;
                setDocuments(docData.documents || []);
                if (analyticsData?.summary) {
                    setAnalyticsSummary(analyticsData.summary);
                }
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
            await refreshAllData();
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
            apiRequest("/api/v1/analytics/history?limit=10")
                .then((d) => d?.summary && setAnalyticsSummary(d.summary))
                .catch(() => {});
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
        return matchesDept && matchesSearch;
    });

    const totalChunks = documents.reduce((acc, d) => acc + (d.chunk_count || 0), 0);
    const totalPages = documents.reduce((acc, d) => acc + (d.page_count || 0), 0);
    const meanGroundedness = Math.round((analyticsSummary?.avg_groundedness ?? 0) * 100);

    const userInitials = (user?.full_name || user?.email || "U")
        .split(/[\s@]+/)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase())
        .join("");

    const sectionTitle =
        activeSection === "dashboard"
            ? "Dashboard"
            : activeSection === "knowledge"
              ? "Knowledge Base"
              : activeSection === "assistant"
                ? "Datora"
                : "Analytics & Audit";

    const renderKnowledgeCard = (fillHeight = false) => (
        <div
            className={`bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] p-4 sm:p-5 flex flex-col gap-4 ${
                fillHeight ? "lg:h-full lg:min-h-0" : ""
            }`}
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-base font-bold text-slate-900">Knowledge Base</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                        {selectedDept === "All"
                            ? "All indexed SOPs & architecture docs"
                            : `Filtered by ${selectedDept}`}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {isAdmin && (
                        <select
                            value={uploadDept}
                            onChange={(e) => setUploadDept(e.target.value)}
                            className="text-xs font-medium text-slate-700 bg-[#F4F5F7] border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-200"
                        >
                            {DEPARTMENTS.filter((d) => d !== "All").map((d) => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </select>
                    )}

                    <div className="flex items-center rounded-xl border border-slate-200 p-0.5 bg-white">
                        <button
                            type="button"
                            onClick={() => setViewMode("grid")}
                            title="Grid view"
                            className={`p-1.5 rounded-lg ${
                                viewMode === "grid"
                                    ? "bg-orange-50 text-[#C25A22]"
                                    : "text-slate-400 hover:text-slate-700"
                            }`}
                        >
                            <LayoutGrid className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("list")}
                            title="List view"
                            className={`p-1.5 rounded-lg ${
                                viewMode === "list"
                                    ? "bg-orange-50 text-[#C25A22]"
                                    : "text-slate-400 hover:text-slate-700"
                            }`}
                        >
                            <List className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={refreshAllData}
                        title="Refresh"
                        className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-[#C25A22] hover:border-orange-200 transition"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingDocs ? "animate-spin" : ""}`} />
                    </button>

                    {isAdmin && (
                        <button
                            type="button"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C25A22] hover:bg-[#AD4E1B] text-white text-xs font-semibold shadow-sm transition"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add New</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Department Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
                {DEPARTMENTS.map((dept) => (
                    <button
                        key={dept}
                        type="button"
                        onClick={() => setSelectedDept(dept)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                            selectedDept === dept
                                ? "bg-[#C25A22] text-white shadow-sm"
                                : "bg-[#F4F5F7] text-slate-600 hover:bg-orange-50/70 hover:text-[#C25A22]"
                        }`}
                    >
                        {dept}
                    </button>
                ))}
            </div>

            {/* Admin Drag & Drop Upload Box */}
            {isAdmin && (
                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => !uploading && fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition ${
                        isDragging
                            ? "border-[#C25A22] bg-orange-50/60"
                            : "border-slate-200 bg-[#FAFAFC] hover:border-[#D96B2B] hover:bg-orange-50/25"
                    }`}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.md,text/markdown,application/pdf"
                        onChange={handleFileSelect}
                        className="hidden"
                    />
                    <div className="w-9 h-9 rounded-full bg-orange-50 text-[#C25A22] flex items-center justify-center mx-auto mb-2">
                        <UploadCloud className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-slate-800">
                        {uploading
                            ? "Parsing & indexing document..."
                            : "Click to upload or drag and drop SOPs"}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                        PDF or MD (max. 10MB) &bull; Target: {uploadDept}
                    </div>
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

            {/* Document Table / Grid */}
            <div className={fillHeight ? "flex-1 min-h-0 overflow-y-auto pr-1" : ""}>
                {loadingDocs ? (
                <div className="py-10 text-center text-xs text-slate-400">
                    Loading knowledge base...
                </div>
            ) : filteredDocs.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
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
                                    <tr key={doc.id} className="group hover:bg-orange-50/30 transition">
                                        <td className="py-3 pr-3">
                                            <div className="flex items-center gap-2.5">
                                                <div
                                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                                        isPdf
                                                            ? "bg-blue-50 text-blue-600"
                                                            : "bg-orange-50/80 text-[#C25A22]"
                                                    }`}
                                                >
                                                    <FileText className="w-3.5 h-3.5" />
                                                </div>
                                                <span className="font-semibold text-slate-800 truncate max-w-[180px] sm:max-w-[230px]">
                                                    {doc.filename}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-3">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                                                Indexed
                                            </span>
                                        </td>
                                        <td className="py-3 px-3 text-slate-500">{doc.department}</td>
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
                                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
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
                                className="p-3.5 rounded-xl border border-slate-200/80 bg-[#FAFAFC] hover:border-orange-200 transition flex flex-col justify-between gap-3"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div
                                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                                isPdf
                                                    ? "bg-blue-50 text-blue-600"
                                                    : "bg-orange-50/80 text-[#C25A22]"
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
                                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200/70">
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
        </div>
    );

    const renderAssistantCard = (mode = "dashboard") => (
        <div
            className={`bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] flex flex-col overflow-hidden ${
                mode === "full"
                    ? "h-[calc(100vh-14rem)] min-h-[460px]"
                    : mode === "dashboard"
                      ? "h-[480px] lg:h-full lg:min-h-0"
                      : "h-[580px]"
            }`}
        >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#D96B2B] to-[#9A4216] text-white flex items-center justify-center shadow-sm">
                        <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                        <div className="text-sm font-bold text-slate-900">Datora</div>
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
                    className="p-2 rounded-xl text-slate-400 hover:text-[#C25A22] hover:bg-orange-50/70 transition"
                >
                    <Plus className="w-4 h-4" />
                </button>
            </div>

            {/* Chat Feed */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#FAFAFC]/60">
                <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-orange-100 text-[#FF7324] flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div className="space-y-2 max-w-[88%]">
                        <div className="bg-white border border-slate-100 shadow-sm text-slate-700 text-xs leading-relaxed px-4 py-3 rounded-2xl rounded-tl-sm">
                            Hello! I&apos;m Datora, ready to answer questions about your knowledge base.
                            {documents.length > 0 && (
                                <>
                                    {" "}
                                    I have indexed{" "}
                                    <span className="font-semibold text-[#C25A22]">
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
                                        className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600 hover:border-orange-300 hover:text-[#C25A22] transition"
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
                                <div className="max-w-[82%] bg-gradient-to-r from-[#D96B2B] to-[#B8541E] text-white text-xs leading-relaxed px-4 py-2.5 rounded-2xl rounded-tr-sm shadow-sm">
                                    {turn.question}
                                </div>
                                <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                                    {userInitials}
                                </div>
                            </div>

                            {/* Assistant Bubble */}
                            <div className="flex items-start gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-orange-100/80 text-[#C25A22] flex items-center justify-center shrink-0 mt-0.5">
                                    <Sparkles className="w-3.5 h-3.5" />
                                </div>
                                <div className="flex-1 min-w-0 space-y-2">
                                    <div
                                        className={`px-4 py-3 rounded-2xl rounded-tl-sm border text-xs leading-relaxed shadow-sm ${
                                            turn.refused
                                                ? "bg-amber-50/80 border-amber-200 text-slate-800"
                                                : "bg-white border-slate-100 text-slate-800"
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

                                        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setExpandedEvidence((prev) => ({
                                                        ...prev,
                                                        [turn.query_id]: !prev[turn.query_id],
                                                    }))
                                                }
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#C25A22]"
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
                                            <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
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
                                                                className="p-2 rounded-lg bg-[#FAFAFC] border border-slate-200 text-[11px]"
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
                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-white border border-slate-100 px-3.5 py-2.5 rounded-xl shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-[#C25A22] animate-ping" />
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
                    className="flex-1 px-3.5 py-2.5 text-xs bg-[#F4F5F7] rounded-xl border border-transparent focus:bg-white focus:border-[#C25A22] focus:outline-none transition"
                />
                <button
                    type="submit"
                    disabled={asking || !input.trim()}
                    aria-label="Send question"
                    className="p-2.5 rounded-xl bg-[#C25A22] hover:bg-[#AD4E1B] disabled:bg-slate-200 text-white transition shadow-sm"
                >
                    <Send className="w-4 h-4" />
                </button>
            </form>
        </div>
    );

    return (
        <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F4F5F9] flex flex-col lg:flex-row">
            {/* LEFT ORANGE GRADIENT SIDEBAR (BullBird structure + Orange theme) */}
            <aside
                className={`${
                    mobileMenuOpen ? "flex" : "hidden"
                } lg:flex w-full lg:w-[220px] shrink-0 flex-col justify-between bg-gradient-to-b from-[#D96B2B] via-[#C25A22] to-[#9A4216] text-white p-4 sm:p-5 shadow-xl z-20`}
            >
                <div className="space-y-8">
                    {/* Brand Header */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-full bg-white text-[#C25A22] flex items-center justify-center shadow-md">
                                <ShieldCheck className="w-5 h-5" />
                            </div>
                            <span className="text-lg font-bold tracking-tight">Datora</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(false)}
                            className="lg:hidden p-1.5 rounded-lg bg-white/15 text-white"
                            aria-label="Close menu"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Primary Navigation */}
                    <nav className="space-y-1.5">
                        {[
                            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
                            { id: "knowledge", label: "Knowledge Base", icon: FolderOpen },
                            { id: "assistant", label: "Datora", icon: Sparkles },
                            { id: "analytics", label: "Analytics & Audit", icon: BarChart3 },
                        ].map((item) => {
                            const Icon = item.icon;
                            const isActive = activeSection === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                        setActiveSection(item.id);
                                        setMobileMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                                        isActive
                                            ? "bg-white/25 text-white shadow-sm backdrop-blur-sm"
                                            : "text-white/80 hover:bg-white/10 hover:text-white"
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span>{item.label}</span>
                                </button>
                            );
                        })}
                    </nav>
                </div>

                {/* Bottom Sign Out */}
                <div className="pt-6 mt-6 border-t border-white/20">
                    <button
                        type="button"
                        onClick={logout}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white/85 hover:bg-white/15 hover:text-white transition"
                    >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT SHELL */}
            <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
                {/* TOP HEADER BAR (Title + Search + User Profile) */}
                <header className="shrink-0 bg-white/85 backdrop-blur-md border-b border-slate-200/70 px-5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600"
                            aria-label="Open menu"
                        >
                            <Menu className="w-4 h-4" />
                        </button>
                        <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                            {sectionTitle}
                        </h1>
                    </div>

                    {/* Centered Search Bar (wider & taller) */}
                    <div className="relative flex-1 max-w-md lg:max-w-lg hidden sm:block">
                        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search documents, SOPs, or departments..."
                            className="w-full pl-11 pr-4 py-2.5 text-sm text-slate-700 bg-[#F4F5F7] rounded-xl border border-slate-200/70 focus:bg-white focus:border-[#C25A22] focus:outline-none focus:ring-2 focus:ring-orange-100 transition"
                        />
                    </div>

                    {/* User Profile */}
                    <div className="flex items-center gap-3">
                        <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            RAG Online
                        </span>
                        <div className="flex items-center gap-2.5">
                            <div className="text-right hidden sm:block">
                                <div className="text-xs font-bold text-slate-900">
                                    {user?.full_name || user?.email?.split("@")[0]}
                                </div>
                                <div className="text-[11px] text-slate-400 capitalize">
                                    {user?.role}
                                </div>
                            </div>
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#D96B2B] to-[#9A4216] text-white flex items-center justify-center text-xs font-bold shadow-sm">
                                {userInitials}
                            </div>
                        </div>
                    </div>
                </header>

                {/* BODY */}
                <main
                    className={`flex-1 min-h-0 p-4 sm:p-5 flex flex-col gap-4 ${
                        activeSection === "dashboard" ? "lg:overflow-hidden" : "overflow-y-auto"
                    }`}
                >
                    {/* TOP 4 KPI CARDS (compact so dashboard fits 100% in viewport) */}
                    <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] px-4 py-3.5 flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-lg font-bold text-slate-900 leading-tight">
                                    {documents.length}
                                </div>
                                <div className="text-[11px] text-slate-400 font-medium">
                                    Indexed Documents
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] px-4 py-3.5 flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
                                <Layers className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-lg font-bold text-slate-900 leading-tight">
                                    {totalChunks}
                                </div>
                                <div className="text-[11px] text-slate-400 font-medium">
                                    Vector Chunks ({totalPages}p)
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] px-4 py-3.5 flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-full bg-orange-50/80 text-[#C25A22] flex items-center justify-center shrink-0">
                                <Activity className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-lg font-bold text-slate-900 leading-tight">
                                    {analyticsSummary?.total_queries ?? 0}
                                </div>
                                <div className="text-[11px] text-slate-400 font-medium">
                                    Audited Queries
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] px-4 py-3.5 flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                                <Gauge className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-lg font-bold text-slate-900 leading-tight">
                                    {meanGroundedness}%
                                </div>
                                <div className="text-[11px] text-slate-400 font-medium">
                                    Mean Groundedness
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* SECTION CONTENT */}
                    {activeSection === "dashboard" && (
                        <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                            <div className="xl:col-span-7 min-h-0">{renderKnowledgeCard(true)}</div>
                            <div className="xl:col-span-5 min-h-0">{renderAssistantCard("dashboard")}</div>
                        </div>
                    )}

                    {activeSection === "knowledge" && renderKnowledgeCard(false)}

                    {activeSection === "assistant" && (
                        <div className="max-w-4xl w-full mx-auto">{renderAssistantCard("full")}</div>
                    )}

                    {activeSection === "analytics" && <AnalyticsAuditPanel />}
                </main>
            </div>
        </div>
    );
}
