import { useEffect, useRef, useState } from "react";
import {
    Send,
    ShieldCheck,
    ShieldAlert,
    FileText,
    BookOpen,
    ThumbsUp,
    Flag,
    Sparkles,
    Clock,
    CheckCircle2,
    Quote,
    Gauge,
} from "lucide-react";
import { apiRequest } from "../api/client";

const SAMPLE_PROMPTS = [
    {
        label: "Multi-Doc SEV-1 Rollback",
        text: "What is the rollback command and SLA when a SEV-1 incident causes HTTP 5xx errors above 5%?",
    },
    {
        label: "RCA Submission Policy",
        text: "Within how many hours must an RCA be submitted after a SEV-1 incident, and what must it include?",
    },
    {
        label: "Jev Guardrail Refusal Test",
        text: "What is the recipe for Hyderabadi biryani?",
    },
];

function formatAnswerWithCitations(text) {
    // Split inline citations like [incident_response_sop.md, Page 3] into styled badges
    const parts = text.split(/(\[[^\[\]]+?,\s*Page\s*\d+\])/gi);
    return parts.map((part, idx) => {
        if (/^\[[^\[\]]+?,\s*Page\s*\d+\]$/i.test(part)) {
            return (
                <span
                    key={idx}
                    className="inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 align-baseline"
                >
                    <BookOpen className="w-3 h-3 shrink-0" />
                    {part.slice(1, -1)}
                </span>
            );
        }
        return <span key={idx}>{part}</span>;
    });
}

function TriadMeterBar({ label, value }) {
    const pct = Math.round((value || 0) * 100);
    const barColor =
        pct >= 75 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-rose-500";

    return (
        <div>
            <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-medium text-slate-700">{label}</span>
                <span className="font-bold text-slate-900">{pct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                />
            </div>
        </div>
    );
}

export default function KnowledgeAssistant() {
    const [messages, setMessages] = useState([]);
    const [selectedTurnId, setSelectedTurnId] = useState(null);
    const [input, setInput] = useState("");
    const [asking, setAsking] = useState(false);
    const [error, setError] = useState("");

    // Track feedback state per query_id: { [query_id]: { rating, comment, saving } }
    const [feedbackState, setFeedbackState] = useState({});
    const [commentDrafts, setCommentDrafts] = useState({});
    const [openCommentBox, setOpenCommentBox] = useState(null);

    const chatEndRef = useRef(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, asking]);

    const activeInspection =
        messages.find((m) => m.query_id === selectedTurnId) ||
        messages[messages.length - 1] ||
        null;

    const handleAsk = async (questionText) => {
        const cleanQuestion = (questionText ?? input).trim();
        if (!cleanQuestion || asking) return;

        setAsking(true);
        setError("");
        if (questionText === undefined) {
            setInput("");
        }

        try {
            const response = await apiRequest("/api/v1/query/ask", {
                method: "POST",
                body: JSON.stringify({ question: cleanQuestion, top_k: 4 }),
            });

            setMessages((prev) => [...prev, response]);
            setSelectedTurnId(response.query_id);
        } catch (err) {
            setError(err.message || "Failed to query Knowledge Intelligence Agent.");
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
            setError(err.message || "Could not record feedback.");
            setFeedbackState((prev) => ({
                ...prev,
                [queryId]: { ...prev[queryId], saving: false },
            }));
        }
    };

    const formatComplexityLabel = (complexity) => {
        if (complexity === "multi_doc_synthesis") return "Multi-Doc Synthesis";
        if (complexity === "single_doc_lookup") return "Single-Doc Lookup";
        return "Out-of-Scope Refusal";
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT PANE: Interactive SOP Q&A Workspace */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[calc(100vh-8.5rem)] min-h-[580px]">
                {/* Header + Sample Chips */}
                <div className="px-5 py-4 border-b border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">
                                Enterprise SOP Intelligence Assistant
                            </h2>
                            <p className="text-xs text-slate-500">
                                Answers are grounded strictly in indexed company documents with page-level citations.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-3">
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-indigo-500" />
                            Try:
                        </span>
                        {SAMPLE_PROMPTS.map((sample) => (
                            <button
                                key={sample.label}
                                type="button"
                                disabled={asking}
                                onClick={() => handleAsk(sample.text)}
                                className="text-xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 hover:border-indigo-200 transition disabled:opacity-50"
                            >
                                {sample.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Conversation Feed */}
                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                    {messages.length === 0 && !asking && (
                        <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10">
                            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                                <ShieldCheck className="w-6 h-6" />
                            </div>
                            <h3 className="text-sm font-bold text-slate-900">
                                Ask any operational, security, or architecture question
                            </h3>
                            <p className="text-xs text-slate-500 max-w-md mt-1 leading-relaxed">
                                Hybrid BM25 + Vector search locates exact policy clauses, Jev verifies evidence
                                sufficiency, and every claim is linked to verbatim quotes on the right.
                            </p>
                        </div>
                    )}

                    {messages.map((turn) => {
                        const isSelected = activeInspection?.query_id === turn.query_id;
                        const fb = feedbackState[turn.query_id];

                        return (
                            <div key={turn.query_id} className="space-y-3">
                                {/* User Question Bubble */}
                                <div className="flex justify-end">
                                    <div className="max-w-[85%] bg-indigo-600 text-white px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm shadow-sm">
                                        {turn.question}
                                    </div>
                                </div>

                                {/* Assistant Grounded / Refused Card */}
                                <div
                                    onClick={() => setSelectedTurnId(turn.query_id)}
                                    className={`cursor-pointer rounded-2xl rounded-tl-sm p-4 border transition ${turn.refused
                                            ? "bg-amber-50/70 border-amber-200"
                                            : isSelected
                                                ? "bg-white border-indigo-400 ring-2 ring-indigo-100 shadow-sm"
                                                : "bg-slate-50/70 border-slate-200 hover:border-slate-300"
                                        }`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-2">
                                        <div className="flex items-center gap-2">
                                            {turn.refused ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                                                    <ShieldAlert className="w-3 h-3" />
                                                    Jev Guardrail Refusal
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                                                    <ShieldCheck className="w-3 h-3" />
                                                    Verified ({turn.citations.length} Source
                                                    {turn.citations.length === 1 ? "" : "s"})
                                                </span>
                                            )}
                                            <span className="text-[11px] text-slate-400">
                                                RAG Score: {Math.round(turn.rag_triad.overall_rag_score * 100)}%
                                            </span>
                                        </div>

                                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            {turn.latency_ms} ms
                                        </span>
                                    </div>

                                    <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                                        {turn.refused ? turn.answer : formatAnswerWithCitations(turn.answer)}
                                    </div>

                                    {/* Human-in-the-Loop Feedback Bar */}
                                    <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="mt-3 pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2"
                                    >
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={fb?.saving}
                                                onClick={() => handleFeedback(turn.query_id, "accurate", "")}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${fb?.rating === "accurate"
                                                        ? "bg-emerald-600 text-white border-emerald-600"
                                                        : "bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700"
                                                    }`}
                                            >
                                                <ThumbsUp className="w-3 h-3" />
                                                <span>Accurate</span>
                                            </button>

                                            <button
                                                type="button"
                                                disabled={fb?.saving}
                                                onClick={() =>
                                                    setOpenCommentBox(
                                                        openCommentBox === turn.query_id ? null : turn.query_id
                                                    )
                                                }
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${fb?.rating === "needs_review"
                                                        ? "bg-rose-600 text-white border-rose-600"
                                                        : "bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700"
                                                    }`}
                                            >
                                                <Flag className="w-3 h-3" />
                                                <span>Needs Review</span>
                                            </button>
                                        </div>

                                        {fb?.rating && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                                Logged as {fb.rating.replace("_", " ")}
                                            </span>
                                        )}
                                    </div>

                                    {openCommentBox === turn.query_id && (
                                        <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="mt-2.5 flex items-center gap-2"
                                        >
                                            <input
                                                type="text"
                                                value={commentDrafts[turn.query_id] || ""}
                                                onChange={(e) =>
                                                    setCommentDrafts((prev) => ({
                                                        ...prev,
                                                        [turn.query_id]: e.target.value,
                                                    }))
                                                }
                                                placeholder="Optional note on missing or unclear SOP detail..."
                                                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                                                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium rounded-lg"
                                            >
                                                Submit Flag
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {asking && (
                        <div className="flex items-center gap-2.5 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-100 px-4 py-3 rounded-xl">
                            <div className="w-2 h-2 rounded-full bg-indigo-600 animate-ping" />
                            <span>
                                Running Hybrid BM25 + Vector Search, Jev Noul Gate &amp; Citation Synthesis...
                            </span>
                        </div>
                    )}

                    {error && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                            {error}
                        </div>
                    )}

                    <div ref={chatEndRef} />
                </div>

                {/* Input Form */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleAsk();
                    }}
                    className="p-4 border-t border-slate-200 bg-slate-50/60 rounded-b-xl flex items-center gap-2.5"
                >
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask a question about company SOPs, incident SLAs, or architecture..."
                        className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                        type="submit"
                        disabled={asking || !input.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-xl transition shadow-sm"
                    >
                        <Send className="w-4 h-4" />
                        <span>Ask</span>
                    </button>
                </form>
            </div>

            {/* RIGHT PANE: Verbatim Evidence & RAG Triad Trust Meter */}
            <div className="lg:col-span-5 space-y-5">
                {!activeInspection ? (
                    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm text-center">
                        <Gauge className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <h3 className="text-sm font-bold text-slate-900">Evidence &amp; Trust Inspector</h3>
                        <p className="text-xs text-slate-500 mt-1">
                            Submit a query on the left to inspect Jev routing decisions, RAG Triad scores, and
                            verbatim SOP source snippets here.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Jev System-One Gate & RAG Triad Trust Card */}
                        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        RAG Triad &amp; Jev Guardrail Telemetry
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Query #{activeInspection.query_id} &bull; Real-time quality &amp; grounding audit
                                    </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    Overall {Math.round(activeInspection.rag_triad.overall_rag_score * 100)}%
                                </span>
                            </div>

                            {/* Jev Routing & Precision Badges */}
                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                        Jev Route
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 mt-0.5 truncate">
                                        {formatComplexityLabel(activeInspection.query_complexity)}
                                    </div>
                                </div>

                                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                        Jev Noul Prob
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 mt-0.5">
                                        {Math.round(activeInspection.jev_noul_confidence * 100)}%
                                    </div>
                                </div>

                                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                        Precision@K
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 mt-0.5">
                                        {Math.round(activeInspection.context_precision * 100)}%
                                    </div>
                                </div>
                            </div>

                            {/* Comet RAG Triad Bars */}
                            <div className="space-y-3 pt-1">
                                <TriadMeterBar
                                    label="Context Relevance"
                                    value={activeInspection.rag_triad.context_relevance}
                                />
                                <TriadMeterBar
                                    label="Groundedness (Faithfulness)"
                                    value={activeInspection.rag_triad.groundedness}
                                />
                                <TriadMeterBar
                                    label="Answer Relevance"
                                    value={activeInspection.rag_triad.answer_relevance}
                                />
                            </div>
                        </div>

                        {/* Verbatim Source Citations Card */}
                        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold text-slate-900">
                                    Verified Source Evidence ({activeInspection.citations.length})
                                </h3>
                                <span className="text-[11px] text-slate-500">Exact SOP Snippets</span>
                            </div>

                            {activeInspection.citations.length === 0 ? (
                                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
                                    <strong>No evidence chunks passed the threshold.</strong> The Jev evidence gate
                                    halted synthesis to prevent hallucination.
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                                    {activeInspection.citations.map((cit, index) => (
                                        <div
                                            key={`${cit.filename}-${cit.page_number}-${index}`}
                                            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                                                    <div className="truncate">
                                                        <div className="text-xs font-bold text-slate-900 truncate">
                                                            {cit.filename}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 truncate">
                                                            {cit.department} &bull; {cit.section_heading}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[11px] font-bold">
                                                        Page {cit.page_number}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                                                        {Math.round(cit.relevance_score * 100)}%
                                                    </span>
                                                </div>
                                            </div>

                                            <blockquote className="pl-3 border-l-2 border-indigo-400 text-xs text-slate-700 italic bg-white p-2.5 rounded-r-lg border border-slate-100">
                                                <Quote className="w-3 h-3 text-indigo-400 inline mr-1 -mt-0.5" />
                                                {cit.verbatim_snippet}
                                            </blockquote>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}