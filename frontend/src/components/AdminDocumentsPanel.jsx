import { useEffect, useRef, useState } from "react";
import {
    FileText,
    UploadCloud,
    Trash2,
    CheckCircle2,
    AlertCircle,
    Layers,
    BookOpen,
    Search,
    RefreshCw,
} from "lucide-react";
import { apiRequest } from "../api/client";

const DEPARTMENTS = ["Engineering", "Security", "Operations", "HR", "Legal", "General"];

export default function AdminDocumentsPanel() {
    const [documents, setDocuments] = useState([]);
    const [loadingDocs, setLoadingDocs] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");

    const [selectedFile, setSelectedFile] = useState(null);
    const [department, setDepartment] = useState("Engineering");
    const [uploading, setUploading] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const [banner, setBanner] = useState(null); // { type: "success" | "error", text: string }
    const fileInputRef = useRef(null);

    const fetchDocuments = async () => {
        setLoadingDocs(true);
        try {
            const data = await apiRequest("/api/v1/documents");
            setDocuments(data.documents || []);
        } catch (err) {
            setBanner({
                type: "error",
                text: err.message || "Failed to load indexed documents.",
            });
        } finally {
            setLoadingDocs(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, []);

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setSelectedFile(file);
        setBanner(null);
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!selectedFile) {
            setBanner({ type: "error", text: "Please select a .pdf or .md SOP file first." });
            return;
        }

        setUploading(true);
        setBanner(null);

        try {
            const formData = new FormData();
            formData.append("file", selectedFile);
            formData.append("department", department);

            const created = await apiRequest("/api/v1/documents/upload", {
                method: "POST",
                body: formData,
            });

            setBanner({
                type: "success",
                text: `Indexed "${created.filename}" (${created.page_count} page(s), ${created.chunk_count} contextual chunks) under ${created.department}.`,
            });
            setSelectedFile(null);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
            await fetchDocuments();
        } catch (err) {
            setBanner({
                type: "error",
                text: err.message || "Document upload failed.",
            });
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (doc) => {
        const confirmed = window.confirm(
            `Remove "${doc.filename}" and all ${doc.chunk_count} vector chunks from ChromaDB?`
        );
        if (!confirmed) return;

        setDeletingId(doc.id);
        setBanner(null);
        try {
            const res = await apiRequest(`/api/v1/documents/${doc.id}`, {
                method: "DELETE",
            });
            setBanner({
                type: "success",
                text: res.message || `Deleted "${doc.filename}".`,
            });
            setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
        } catch (err) {
            setBanner({
                type: "error",
                text: err.message || "Failed to delete document.",
            });
        } finally {
            setDeletingId(null);
        }
    };

    const totalPages = documents.reduce((acc, d) => acc + (d.page_count || 0), 0);
    const totalChunks = documents.reduce((acc, d) => acc + (d.chunk_count || 0), 0);

    const filteredDocs = documents.filter(
        (d) =>
            d.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
            d.department.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
                    <div className="w-11 h-11 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <FileText className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Indexed SOPs
                        </div>
                        <div className="text-2xl font-bold text-slate-900 mt-0.5">{documents.length}</div>
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
                    <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Parsed Pages
                        </div>
                        <div className="text-2xl font-bold text-slate-900 mt-0.5">{totalPages}</div>
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
                    <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                        <Layers className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Contextual Vector Chunks
                        </div>
                        <div className="text-2xl font-bold text-slate-900 mt-0.5">{totalChunks}</div>
                    </div>
                </div>
            </div>

            {/* Upload Form Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="mb-4">
                    <h2 className="text-base font-bold text-slate-900">
                        Ingest New Company SOP or Architecture Document
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Supported formats: <span className="font-medium text-slate-700">.pdf</span> and{" "}
                        <span className="font-medium text-slate-700">.md</span> (max 10 MB). Documents are
                        parsed with page metadata and Contextual Retrieval headers.
                    </p>
                </div>

                {banner && (
                    <div
                        className={`mb-4 flex items-start gap-2.5 p-3.5 rounded-lg text-sm border ${banner.type === "success"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-red-50 border-red-200 text-red-700"
                            }`}
                    >
                        {banner.type === "success" ? (
                            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                        ) : (
                            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                        )}
                        <span>{banner.text}</span>
                    </div>
                )}

                <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-6">
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                            SOP File (.pdf / .md)
                        </label>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,.md,text/markdown,application/pdf"
                            onChange={handleFileSelect}
                            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 border border-slate-300 rounded-lg cursor-pointer bg-slate-50"
                        />
                    </div>

                    <div className="md:col-span-3">
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                            Department Tag
                        </label>
                        <select
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            {DEPARTMENTS.map((dept) => (
                                <option key={dept} value={dept}>
                                    {dept}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-3">
                        <button
                            type="submit"
                            disabled={uploading || !selectedFile}
                            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg transition shadow-sm"
                        >
                            <UploadCloud className="w-4 h-4" />
                            <span>{uploading ? "Indexing..." : "Upload & Index"}</span>
                        </button>
                    </div>
                </form>
            </div>

            {/* Indexed Document Inventory Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="text-base font-bold text-slate-900">Indexed Knowledge Base</h3>
                        <p className="text-xs text-slate-500">
                            Active documents searchable by the Hybrid RAG &amp; Jev Evidence Gate.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter by file or dept..."
                                className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={fetchDocuments}
                            title="Refresh list"
                            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition"
                        >
                            <RefreshCw className={`w-4 h-4 ${loadingDocs ? "animate-spin" : ""}`} />
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                <th className="py-3 px-6">Document Name</th>
                                <th className="py-3 px-4">Department</th>
                                <th className="py-3 px-4">Pages</th>
                                <th className="py-3 px-4">Chunks</th>
                                <th className="py-3 px-4">Indexed On</th>
                                <th className="py-3 px-6 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                            {loadingDocs ? (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-500">
                                        Loading indexed documents...
                                    </td>
                                </tr>
                            ) : filteredDocs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-500">
                                        No matching documents found in the knowledge base.
                                    </td>
                                </tr>
                            ) : (
                                filteredDocs.map((doc) => (
                                    <tr key={doc.id} className="hover:bg-slate-50/80 transition">
                                        <td className="py-3.5 px-6 font-medium text-slate-900 flex items-center gap-2.5">
                                            <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                                            <span>{doc.filename}</span>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                                {doc.department}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-slate-600">{doc.page_count}</td>
                                        <td className="py-3.5 px-4 text-slate-600">{doc.chunk_count}</td>
                                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                                            {new Date(doc.uploaded_at).toLocaleString()}
                                        </td>
                                        <td className="py-3.5 px-6 text-right">
                                            <button
                                                type="button"
                                                disabled={deletingId === doc.id}
                                                onClick={() => handleDelete(doc)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg border border-transparent hover:border-red-200 disabled:opacity-50 transition"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                <span>{deletingId === doc.id ? "Removing..." : "Delete"}</span>
                                            </button>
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