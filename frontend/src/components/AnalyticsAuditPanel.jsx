import { useEffect, useState } from "react";
import {
    BarChart3,
    ShieldCheck,
    ShieldAlert,
    Clock,
    RefreshCw,
    ThumbsUp,
    Flag,
    CheckCircle2,
} from "lucide-react";
import { apiRequest } from "../api/client";

export default function AnalyticsAuditPanel() {
    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState("all"); // all | cited | refused | needs_review
    const [error, setError] = useState("");

    const fetchAnalytics = async () => {
        setLoading(true);
        setError("");
        try {
            const data = await apiRequest("/api/v1/analytics/history?limit=50");
            setSummary(data.summary);
            setHistory(data.history || []);
        } catch (err) {
            setError(err.message || "Failed to load audit analytics.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const filteredHistory = history.filter((item) => {
        if (filter === "cited") return !item.refused;
        if (filter === "refused") return item.refused;
        if (filter === "needs_review") return item.feedback?.rating === "needs_review";
        return true;
    });

    return (
        <div className="space-y-6">
            {/* Visual RAG Triad & Outcome Breakdown (matching BullBird chart row) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] p-6">
                    <div className="flex items-center justify-between mb-5">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">
                                RAG Triad Performance
                            </h2>
                            <p className="text-xs text-slate-400">
                                Mean evaluation scores across {summary?.total_queries ?? 0} audited queries
                            </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-[#C25A22]">
                            Avg {summary?.avg_latency_ms ?? 0} ms
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-6 items-end h-44 pt-4 px-2">
                        {[
                            {
                                label: "Context Relevance",
                                val: Math.round((summary?.avg_context_relevance ?? 0) * 100),
                                color: "from-[#D96B2B] to-[#9A4216]",
                            },
                            {
                                label: "Groundedness",
                                val: Math.round((summary?.avg_groundedness ?? 0) * 100),
                                color: "from-emerald-400 to-emerald-500",
                            },
                            {
                                label: "Answer Relevance",
                                val: Math.round((summary?.avg_answer_relevance ?? 0) * 100),
                                color: "from-sky-400 to-sky-500",
                            },
                        ].map((bar) => (
                            <div key={bar.label} className="flex flex-col items-center h-full justify-end">
                                <span className="text-xs font-bold text-slate-800 mb-1.5">
                                    {bar.val}%
                                </span>
                                <div className="w-12 sm:w-16 h-28 bg-slate-100 rounded-xl overflow-hidden flex items-end">
                                    <div
                                        className={`w-full bg-gradient-to-t ${bar.color} rounded-t-xl transition-all duration-700`}
                                        style={{ height: `${Math.max(bar.val, 6)}%` }}
                                    />
                                </div>
                                <span className="text-[11px] font-medium text-slate-500 mt-2 text-center">
                                    {bar.label}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] p-6 flex flex-col justify-between">
                    <div>
                        <h2 className="text-base font-bold text-slate-900">
                            Verification &amp; Feedback
                        </h2>
                        <p className="text-xs text-slate-400">
                            Guardrail outcomes and human-in-the-loop ratings
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 my-4">
                        <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                            <div className="text-lg font-bold text-emerald-700">
                                {history.filter((h) => !h.refused).length}
                            </div>
                            <div className="text-[11px] font-medium text-emerald-800">
                                Cited Answers
                            </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100">
                            <div className="text-lg font-bold text-amber-700">
                                {history.filter((h) => h.refused).length}
                            </div>
                            <div className="text-[11px] font-medium text-amber-800">
                                Jev Refusals
                            </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-100">
                            <div className="text-lg font-bold text-[#C25A22]">
                                {summary?.accurate_ratings ?? 0}
                            </div>
                            <div className="text-[11px] font-medium text-orange-900">
                                Accurate Ratings
                            </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-100">
                            <div className="text-lg font-bold text-rose-600">
                                {summary?.needs_review_ratings ?? 0}
                            </div>
                            <div className="text-[11px] font-medium text-rose-800">
                                Needs Review
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Audit Log Table */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-base font-bold text-slate-900">
                            RAG Triad Compliance &amp; Query Audit Log
                        </h2>
                        <p className="text-xs text-slate-500">
                            Every query, refusal decision, Triad score, and user feedback rating persisted in SQLite.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {[
                            { id: "all", label: "All" },
                            { id: "cited", label: "Grounded" },
                            { id: "refused", label: "Jev Refused" },
                            { id: "needs_review", label: "Needs Review" },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilter(tab.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${filter === tab.id
                                        ? "bg-[#C25A22] text-white border-[#C25A22]"
                                        : "bg-white text-slate-600 border-slate-200 hover:bg-orange-50 hover:text-[#C25A22]"
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}

                        <button
                            type="button"
                            onClick={fetchAnalytics}
                            title="Refresh Audit Logs"
                            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="m-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                        {error}
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                <th className="py-3 px-6">ID &amp; User</th>
                                <th className="py-3 px-4">Question &amp; Outcome</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4">RAG Triad (C / G / A)</th>
                                <th className="py-3 px-4">Latency</th>
                                <th className="py-3 px-6">Feedback</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-500">
                                        Loading audit telemetry...
                                    </td>
                                </tr>
                            ) : filteredHistory.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-500">
                                        No query audit logs match this filter.
                                    </td>
                                </tr>
                            ) : (
                                filteredHistory.map((row) => (
                                    <tr key={row.query_id} className="hover:bg-slate-50/80 transition align-top">
                                        <td className="py-3.5 px-6 whitespace-nowrap">
                                            <div className="font-bold text-slate-900">#{row.query_id}</div>
                                            <div className="text-slate-500">{row.user_email}</div>
                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                {new Date(row.created_at).toLocaleString()}
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4 max-w-md">
                                            <div className="font-semibold text-slate-900">{row.question}</div>
                                            <div className="text-slate-600 mt-1 line-clamp-2">{row.answer}</div>
                                        </td>

                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                            {row.refused ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800">
                                                    <ShieldAlert className="w-3 h-3" />
                                                    Refused
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-emerald-100 text-emerald-800">
                                                    <ShieldCheck className="w-3 h-3" />
                                                    {row.citation_count} Citation{row.citation_count === 1 ? "" : "s"}
                                                </span>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-700">
                                            {Math.round(row.rag_triad.context_relevance * 100)}% /{" "}
                                            <span className="font-bold text-emerald-700">
                                                {Math.round(row.rag_triad.groundedness * 100)}%
                                            </span>{" "}
                                            / {Math.round(row.rag_triad.answer_relevance * 100)}%
                                        </td>

                                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                                            <span className="inline-flex items-center gap-1">
                                                <Clock className="w-3 h-3 text-slate-400" />
                                                {row.latency_ms} ms
                                            </span>
                                        </td>

                                        <td className="py-3.5 px-6">
                                            {!row.feedback ? (
                                                <span className="text-slate-400 italic">Unrated</span>
                                            ) : row.feedback.rating === "accurate" ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                                                    <ThumbsUp className="w-3 h-3" />
                                                    Accurate
                                                </span>
                                            ) : (
                                                <div>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                                                        <Flag className="w-3 h-3" />
                                                        Needs Review
                                                    </span>
                                                    {row.feedback.comment && (
                                                        <p className="text-[11px] text-slate-500 mt-1 max-w-[180px]">
                                                            "{row.feedback.comment}"
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}