import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./components/LoginPage";
import Navbar from "./components/Navbar";
import KnowledgeAssistant from "./components/KnowledgeAssistant";
import AdminDocumentsPanel from "./components/AdminDocumentsPanel";
import AnalyticsAuditPanel from "./components/AnalyticsAuditPanel";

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
        {activeTab === "chat" && <KnowledgeAssistant />}
        {activeTab === "admin" && user.role === "admin" && <AdminDocumentsPanel />}
        {activeTab === "analytics" && <AnalyticsAuditPanel />}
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