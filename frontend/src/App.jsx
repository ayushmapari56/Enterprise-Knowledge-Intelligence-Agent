import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./components/LoginPage";
import Navbar from "./components/Navbar";

function WorkspaceShell() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("chat");

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm font-medium">
        Restoring authenticated session...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === "chat" && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Split-Screen Knowledge Assistant & Evidence Viewer
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Authenticated as <span className="font-semibold">{user.email}</span> ({user.role}).
              Ready for Day 12 split-screen chat and RAG Triad trust meter integration.
            </p>
          </div>
        )}

        {activeTab === "admin" && user.role === "admin" && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Knowledge Base Document Management
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Admin RBAC verified. Ready for Day 11 SOP upload and indexed document table.
            </p>
          </div>
        )}

        {activeTab === "analytics" && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              RAG Triad Evaluation & Query Audit Trail
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Ready for Day 12 live RAG Triad metrics and feedback inspection table.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceShell />
    </AuthProvider>
  );
}