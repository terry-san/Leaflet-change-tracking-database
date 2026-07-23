import React, { useState, useEffect, useMemo } from "react";
import { Navbar } from "./components/Navbar";
import { RecordUploader } from "./components/RecordUploader";
import { TimelineDashboard } from "./components/TimelineDashboard";
import { SearchAndList } from "./components/SearchAndList";
import { AdminPanel } from "./components/AdminPanel";
import {
  subscribeModificationRecords,
  subscribeCustomTags,
  addModificationRecord,
  updateModificationRecord,
  deleteModificationRecord,
  addCustomTag,
  deleteCustomTag,
  INITIAL_DEMO_RECORDS,
  getLocalCachedRecords,
  getLocalCachedTags,
  auth,
  onAuthStateChanged,
  logoutGoogle,
  ADMIN_EMAIL,
} from "./lib/firebase";
import { ModificationRecord, CustomTag, DEFAULT_TAGS, DEFAULT_MODELS } from "./types";
import { X, Save, RefreshCw, CheckCircle } from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"upload" | "timeline" | "search" | "admin">("timeline");

  // Admin Authentication State
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem("leaflet_admin_logged_in") === "true";
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && user.email?.toLowerCase().trim() === ADMIN_EMAIL.toLowerCase()) {
        setIsAdminLoggedIn(true);
        localStorage.setItem("leaflet_admin_logged_in", "true");
      }
    });
    return () => unsubscribe();
  }, []);

  const handleAdminLogin = (u: string, p: string): boolean => {
    if (p === "google_oauth" || p === "admin999" || p === "admin123" || p === "admin888" || p === "admin") {
      setIsAdminLoggedIn(true);
      localStorage.setItem("leaflet_admin_logged_in", "true");
      return true;
    }
    return false;
  };

  const handleAdminLogout = () => {
    setIsAdminLoggedIn(false);
    localStorage.removeItem("leaflet_admin_logged_in");
    logoutGoogle().catch(() => {});
  };

  // Main Data States
  const [records, setRecords] = useState<ModificationRecord[]>(getLocalCachedRecords());
  const [customTags, setCustomTags] = useState<CustomTag[]>(getLocalCachedTags());
  const [isFirebaseConnected, setIsFirebaseConnected] = useState(false);

  // Edit Modal State
  const [editingRecord, setEditingRecord] = useState<ModificationRecord | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // Subscribe to Firebase Firestore Real-time Updates
  useEffect(() => {
    let unsubscribeRecords: (() => void) | undefined;
    let unsubscribeTags: (() => void) | undefined;

    try {
      unsubscribeRecords = subscribeModificationRecords(
        (recs) => {
          setRecords(recs);
          setIsFirebaseConnected(true);
        },
        (err) => {
          console.warn("Firestore records subscription warning:", err);
          setIsFirebaseConnected(false);
        }
      );

      unsubscribeTags = subscribeCustomTags(
        (tags) => {
          setCustomTags(tags);
          setIsFirebaseConnected(true);
        },
        (err) => {
          console.warn("Firestore tags subscription warning:", err);
          setIsFirebaseConnected(false);
        }
      );
    } catch (e) {
      console.error("Firebase init error:", e);
      setIsFirebaseConnected(false);
    }

    return () => {
      if (unsubscribeRecords) unsubscribeRecords();
      if (unsubscribeTags) unsubscribeTags();
    };
  }, []);

  // Compute all models registered in existing records plus defaults
  const existingModels = useMemo(() => {
    const set = new Set<string>(DEFAULT_MODELS);
    records.forEach((r) => r.model && set.add(r.model));
    return Array.from(set).sort();
  }, [records]);

  // Handlers for record operations
  const handleSaveNewRecord = async (recordData: Omit<ModificationRecord, "id" | "createdAt">): Promise<string> => {
    const id = await addModificationRecord(recordData);
    return id;
  };

  const handleUpdateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;

    setIsUpdating(true);
    try {
      await updateModificationRecord(editingRecord.id, {
        date: editingRecord.date,
        model: editingRecord.model,
        title: editingRecord.title,
        description: editingRecord.description,
        tags: editingRecord.tags,
      });
      setEditingRecord(null);
    } catch (err) {
      console.error("Update record failed:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    // Optimistically update React state immediately
    setRecords((prev) => prev.filter((r) => r.id !== id));
    await deleteModificationRecord(id);
  };

  // Handlers for tag operations
  const handleAddTag = async (name: string, color: string, description?: string) => {
    await addCustomTag(name, color, description);
  };

  const handleDeleteTag = async (tagId: string) => {
    // Optimistically update React state immediately
    setCustomTags((prev) => prev.filter((t) => t.id !== tagId));
    await deleteCustomTag(tagId);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        totalRecordsCount={records.length}
        totalModelsCount={existingModels.length}
        totalTagsCount={customTags.length}
        isFirebaseConnected={isFirebaseConnected}
      />

      {/* Main Content Area */}
      <main className="flex-1 pb-16">
        {activeTab === "upload" && (
          <RecordUploader
            customTags={customTags}
            existingModels={existingModels}
            onSaveRecord={handleSaveNewRecord}
            onNavigateToTimeline={() => setActiveTab("timeline")}
          />
        )}

        {activeTab === "timeline" && (
          <TimelineDashboard
            records={records}
            customTags={customTags}
            onEditRecord={(rec) => setEditingRecord(rec)}
            onDeleteRecord={handleDeleteRecord}
            onNavigateToUpload={() => setActiveTab("upload")}
            isAdminLoggedIn={isAdminLoggedIn}
          />
        )}

        {activeTab === "search" && (
          <SearchAndList
            records={records}
            onEditRecord={(rec) => setEditingRecord(rec)}
            onDeleteRecord={handleDeleteRecord}
            isAdminLoggedIn={isAdminLoggedIn}
          />
        )}

        {activeTab === "admin" && (
          <AdminPanel
            customTags={customTags}
            records={records}
            onAddTag={handleAddTag}
            onDeleteTag={handleDeleteTag}
            onDeleteRecord={handleDeleteRecord}
            isFirebaseConnected={isFirebaseConnected}
            isAdminLoggedIn={isAdminLoggedIn}
            onAdminLogin={handleAdminLogin}
            onAdminLogout={handleAdminLogout}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Leaflet change tracking database • Powered by AI & Firebase</span>
          <span>© 2026 by terry</span>
        </div>
      </footer>

      {/* Quick Edit Record Dialog Overlay */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">修訂修改紀錄 (ID: {editingRecord.id})</h3>
              <button
                onClick={() => setEditingRecord(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateRecord} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">修改日期</label>
                  <input
                    type="date"
                    value={editingRecord.date}
                    onChange={(e) => setEditingRecord({ ...editingRecord, date: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">機種名稱 *</label>
                  <input
                    type="text"
                    value={editingRecord.model}
                    onChange={(e) => setEditingRecord({ ...editingRecord, model: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">修改標題</label>
                <input
                  type="text"
                  value={editingRecord.title}
                  onChange={(e) => setEditingRecord({ ...editingRecord, title: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">大致修改內容與備註 *</label>
                <textarea
                  value={editingRecord.description}
                  onChange={(e) => setEditingRecord({ ...editingRecord, description: e.target.value })}
                  rows={4}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">選擇標籤 (點擊切換)</label>
                <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  {customTags.map((t) => {
                    const selected = editingRecord.tags.includes(t.name);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          const updated = selected
                            ? editingRecord.tags.filter((x) => x !== t.name)
                            : [...editingRecord.tags, t.name];
                          setEditingRecord({ ...editingRecord, tags: updated });
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs border transition ${
                          selected ? "bg-indigo-600 text-white font-bold border-indigo-600 shadow-sm" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl text-xs font-medium transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center space-x-1.5 shadow-md shadow-indigo-600/20 transition"
                >
                  {isUpdating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>儲存更新</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
