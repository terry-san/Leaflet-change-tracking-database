import React, { useState, useEffect } from "react";
import {
  Settings,
  Tag,
  Trash2,
  Plus,
  ShieldAlert,
  Database,
  Cloud,
  CheckCircle,
  AlertTriangle,
  Download,
  Upload,
  RefreshCw,
  Cpu,
  Layers,
  Palette,
  Lock,
  LogOut,
  KeyRound,
  UserCheck,
  Eye,
  EyeOff
} from "lucide-react";
import { CustomTag, ModificationRecord } from "../types";
import { ConfirmModal } from "./ConfirmModal";
import {
  loginWithGoogle,
  loginWithGoogleRedirect,
  checkRedirectResult,
  logoutGoogle,
  ADMIN_EMAIL
} from "../lib/firebase";

interface AdminPanelProps {
  customTags: CustomTag[];
  records: ModificationRecord[];
  onAddTag: (name: string, color: string, description?: string) => Promise<void>;
  onDeleteTag: (tagId: string) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
  isFirebaseConnected: boolean;
  isAdminLoggedIn: boolean;
  onAdminLogin: (username: string, password: string) => boolean;
  onAdminLogout: () => void;
}

const COLOR_PRESETS = [
  { name: "天空藍", value: "bg-blue-100 text-blue-800 border-blue-300" },
  { name: "翡翠綠", value: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  { name: "紫色", value: "bg-purple-100 text-purple-800 border-purple-300" },
  { name: "琥珀黃", value: "bg-amber-100 text-amber-800 border-amber-300" },
  { name: "玫瑰紅", value: "bg-rose-100 text-rose-800 border-rose-300" },
  { name: "靛青", value: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  { name: "青綠", value: "bg-cyan-100 text-cyan-800 border-cyan-300" },
  { name: "深石灰", value: "bg-slate-200 text-slate-800 border-slate-400" },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  customTags,
  records,
  onAddTag,
  onDeleteTag,
  onDeleteRecord,
  isFirebaseConnected,
  isAdminLoggedIn,
  onAdminLogin,
  onAdminLogout,
}) => {
  // Login Form States
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // New Tag Form state
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(COLOR_PRESETS[0].value);
  const [newTagDesc, setNewTagDesc] = useState("");
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [tagError, setTagError] = useState<string | null>(null);

  // Selected records for batch deletion
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  // Custom Confirm Modal State
  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);

  const showToast = (msg: string) => {
    setAdminToast(msg);
    setTimeout(() => {
      setAdminToast(null);
    }, 3000);
  };

  useEffect(() => {
    if (!isAdminLoggedIn) {
      checkRedirectResult()
        .then(async (user) => {
          if (user) {
            const userEmail = (user.email || "").toLowerCase().trim();
            if (userEmail === ADMIN_EMAIL.toLowerCase()) {
              showToast(`歡迎回來！Google 帳號 (${user.email}) 驗證成功`);
              onAdminLogin("admin", "google_oauth");
            } else {
              await logoutGoogle();
              setLoginError(`權限不足：Google 帳號「${user.email}」未獲得管理者權限 (已綁定帳號: ${ADMIN_EMAIL})`);
            }
          }
        })
        .catch((err) => {
          console.error("Redirect login check failed:", err);
        });
    }
  }, [isAdminLoggedIn]);

  const handleGoogleSignIn = async (useRedirect = false) => {
    setIsGoogleSigningIn(true);
    setLoginError(null);
    try {
      if (useRedirect) {
        await loginWithGoogleRedirect();
        return;
      }

      const user = await loginWithGoogle();
      const userEmail = (user.email || "").toLowerCase().trim();
      if (userEmail === ADMIN_EMAIL.toLowerCase()) {
        showToast(`歡迎回來！Google 帳號 (${user.email}) 驗證成功`);
        onAdminLogin("admin", "google_oauth");
      } else {
        await logoutGoogle();
        setLoginError(`權限不足：Google 帳號「${user.email}」未獲得管理者權限 (已綁定帳號: ${ADMIN_EMAIL})`);
      }
    } catch (err: any) {
      console.error("Google sign-in error:", err);
      const errCode = err?.code || "";
      
      if (errCode === "auth/unauthorized-domain") {
        setLoginError(
          `網域未授權 (${window.location.hostname})：請至 Firebase Console -> Authentication -> Settings -> Authorized domains 將目前的網域新增至授權清單。`
        );
      } else if (errCode === "auth/operation-not-allowed") {
        setLoginError(
          "Firebase 未啟用 Google 登入方式：請至 Firebase Console -> Authentication -> Sign-in method 點擊啟用「Google」。"
        );
      } else {
        setLoginError(
          `Google 驗證視窗已被關閉或發生錯誤 (${errCode || "無效請求"})。請確認在 Firebase Console 的 Authentication 頁面已啟用「Google」登入服務，且已被新增為授權網域 (Authorized Domain)。`
        );
      }
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const success = onAdminLogin(loginUsername, loginPassword);
    if (!success) {
      setLoginError("管理者帳號或密碼錯誤，請重新確認！");
    } else {
      setLoginPassword("");
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) {
      setTagError("請輸入自訂標籤名稱");
      return;
    }

    if (customTags.some((t) => t.name.toLowerCase() === newTagName.trim().toLowerCase())) {
      setTagError("此標籤名稱已存在！");
      return;
    }

    setIsAddingTag(true);
    setTagError(null);

    try {
      await onAddTag(newTagName.trim(), newTagColor, newTagDesc.trim());
      setNewTagName("");
      setNewTagDesc("");
    } catch (err: any) {
      setTagError(err?.message || "建立標籤失敗");
    } finally {
      setIsAddingTag(false);
    }
  };

  const handleToggleSelectRecord = (id: string) => {
    if (selectedRecordIds.includes(id)) {
      setSelectedRecordIds(selectedRecordIds.filter((rId) => rId !== id));
    } else {
      setSelectedRecordIds([...selectedRecordIds, id]);
    }
  };

  const handleSelectAll = () => {
    if (selectedRecordIds.length === records.length) {
      setSelectedRecordIds([]);
    } else {
      setSelectedRecordIds(records.map((r) => r.id));
    }
  };

  const handleBatchDelete = () => {
    if (selectedRecordIds.length === 0) return;
    const count = selectedRecordIds.length;
    const idsToDelete = [...selectedRecordIds];

    setConfirmModalConfig({
      isOpen: true,
      title: "批次刪除改裝紀錄",
      message: `警告：您確定要刪除所選取的 ${count} 筆修改紀錄嗎？此動作將會從 Firebase 資料庫中移除，不可復原！`,
      onConfirm: async () => {
        setIsBatchDeleting(true);
        setSelectedRecordIds([]);

        try {
          for (const id of idsToDelete) {
            await onDeleteRecord(id);
          }
          showToast(`已成功刪除 ${count} 筆修改紀錄！`);
        } catch (err) {
          console.error("Batch delete failed:", err);
          showToast("批次刪除過程中發生異常，請重試");
        } finally {
          setIsBatchDeleting(false);
        }
      },
    });
  };

  // Export database backup
  const handleExportBackup = () => {
    const backupData = {
      app: "LEAFLET Modification Memory Database",
      version: "1.0",
      exportedAt: new Date().toISOString(),
      customTags,
      records,
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `LEAFLET_DB_Backup_${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Render Login Form if Admin is NOT logged in
  if (!isAdminLoggedIn) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-center mx-auto text-indigo-600 shadow-sm">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">管理者安全登入</h2>
            <p className="text-xs text-slate-500">
              存取 LEAFLET 後台維護、標籤管理與系統設定權限
            </p>
          </div>

          <div className="space-y-4">
            {/* Google OAuth Login Button */}
            <button
              type="button"
              onClick={() => handleGoogleSignIn(false)}
              disabled={isGoogleSigningIn}
              className="w-full py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm shadow-sm hover:shadow transition flex items-center justify-center space-x-2.5 disabled:opacity-50"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{isGoogleSigningIn ? "Google 驗證處理中..." : "使用 Google 帳號登入"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleGoogleSignIn(true)}
              disabled={isGoogleSigningIn}
              className="w-full text-xs text-indigo-600 hover:text-indigo-800 font-medium text-center py-1.5 transition flex items-center justify-center space-x-1"
            >
              <span>若彈出視窗遭封鎖，點此改用「頁面轉向登入」</span>
            </button>

            {loginError && (
              <div className="text-xs text-rose-700 bg-rose-50 p-3.5 rounded-2xl border border-rose-200 font-medium space-y-1.5 leading-relaxed">
                <p className="font-bold text-rose-800 flex items-center space-x-1">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>登入驗證提示：</span>
                </p>
                <p>{loginError}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Admin Logged In View
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Admin Title Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Settings className="w-6 h-6 text-indigo-600" />
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              LEAFLET 資料庫後台視覺化管理介面
            </h1>
          </div>
          <p className="text-sm text-slate-500">
            管理自訂分類標籤、執行批次數據清理刪除、與檢視 Firebase Cloud Firestore 連線規格。
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={handleExportBackup}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-semibold text-xs sm:text-sm rounded-xl flex items-center space-x-2 transition shadow-sm"
          >
            <Download className="w-4 h-4 text-indigo-600" />
            <span>匯出 JSON 備份</span>
          </button>

          <button
            onClick={onAdminLogout}
            className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-xs sm:text-sm rounded-xl flex items-center space-x-1.5 transition shadow-sm"
            title="登出管理者模式"
          >
            <LogOut className="w-4 h-4 text-rose-600" />
            <span>登出管理者</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {adminToast && (
        <div className="bg-indigo-600 text-white px-4 py-3 rounded-xl shadow-lg flex items-center justify-between text-xs font-bold animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-4 h-4 text-emerald-300" />
            <span>{adminToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setAdminToast(null)}
            className="text-white/80 hover:text-white text-xs"
          >
            關閉
          </button>
        </div>
      )}

      {/* Cloud & System Health Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Firebase Firestore 雲端狀態</span>
            <Cloud className={`w-4 h-4 ${isFirebaseConnected ? "text-emerald-600" : "text-amber-500"}`} />
          </div>
          <p className="text-lg font-extrabold text-slate-900">
            {isFirebaseConnected ? "連線運作正常" : "離線快取防護模式"}
          </p>
          <p className="text-[11px] text-slate-500">
            專案: astral-grid-z8gvj • 資料庫: Firestore Cloud DB
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">已儲存修改紀錄總數</span>
            <Database className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-extrabold text-indigo-600">{records.length} <span className="text-sm font-normal text-slate-500">筆</span></p>
          <p className="text-[11px] text-slate-500">
            具備時間軸與全文字索引
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">自訂分類標籤數</span>
            <Tag className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-emerald-600">{customTags.length} <span className="text-sm font-normal text-slate-500">個</span></p>
          <p className="text-[11px] text-slate-500">
            可供 AI 自動推薦與手動歸類
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Section 1: Custom Tag Management */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                <Tag className="w-5 h-5 text-emerald-600" />
                <span>建立與管理自訂標籤</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                建立特定領域的標籤，系統解析資料時會自動優先套用您建立的自訂標籤。
              </p>
            </div>

            {/* Create Tag Form */}
            <form onSubmit={handleCreateTag} className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  標籤名稱 *
                </label>
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="例如：高壓漏電測試、馬達散熱、伺服驅動器"
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Color Preset Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center space-x-1">
                  <Palette className="w-3.5 h-3.5 text-indigo-600" />
                  <span>標籤配色樣式</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setNewTagColor(preset.value)}
                      className={`p-1.5 rounded-lg text-[11px] font-semibold border transition text-center ${preset.value} ${
                        newTagColor === preset.value ? "ring-2 ring-indigo-500 ring-offset-2 ring-offset-white" : "opacity-80 hover:opacity-100"
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  標籤說明備註 (可選)
                </label>
                <input
                  type="text"
                  value={newTagDesc}
                  onChange={(e) => setNewTagDesc(e.target.value)}
                  placeholder="簡述此標籤適用之維修情境..."
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {tagError && (
                <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded-lg border border-rose-200">
                  {tagError}
                </p>
              )}

              <button
                type="submit"
                disabled={isAddingTag || !newTagName.trim()}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm flex items-center justify-center space-x-1.5 transition disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>新增自訂標籤存入 Firebase</span>
              </button>
            </form>

            {/* Existing Custom Tags List */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                <span>目前系統標籤清單 ({customTags.length})</span>
                <span className="text-[11px] text-slate-400">管理者可刪除標籤</span>
              </h3>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {customTags.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">無標籤資料</p>
                ) : (
                  customTags.map((tag) => {
                    const usageCount = records.filter((r) => r.tags?.includes(tag.name)).length;

                    return (
                      <div
                        key={tag.id}
                        className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center space-x-2">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${tag.color}`}>
                            {tag.name}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            ({usageCount} 筆使用)
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setConfirmModalConfig({
                              isOpen: true,
                              title: "刪除自訂標籤",
                              message: `確定要刪除標籤「${tag.name}」嗎？此動作無法復原。`,
                              onConfirm: async () => {
                                await onDeleteTag(tag.id);
                                showToast(`已成功刪除標籤「${tag.name}」`);
                              },
                            });
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="刪除自訂標籤"
                        >
                          <Trash2 className="w-4 h-4 text-rose-500" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Record Batch Management & Content Deletion */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                  <Trash2 className="w-5 h-5 text-rose-500" />
                  <span>紀錄維護與批次刪除管理</span>
                </h2>
                <p className="text-xs text-slate-500">
                  允許管理者勾選並刪除過期、錯誤或重複輸入的修改紀錄內容。
                </p>
              </div>

              {selectedRecordIds.length > 0 && (
                <button
                  onClick={handleBatchDelete}
                  disabled={isBatchDeleting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>批次刪除選取 ({selectedRecordIds.length} 筆)</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <button
                onClick={handleSelectAll}
                className="text-indigo-600 hover:underline font-semibold"
              >
                {selectedRecordIds.length === records.length ? "取消全選" : "全選所有紀錄"}
              </button>
              <span>已選擇 {selectedRecordIds.length} / {records.length} 筆</span>
            </div>

            {/* List of records with checkboxes */}
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {records.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">目前資料庫無任何紀錄</p>
              ) : (
                records.map((rec) => {
                  const isChecked = selectedRecordIds.includes(rec.id);
                  return (
                    <div
                      key={rec.id}
                      onClick={() => handleToggleSelectRecord(rec.id)}
                      className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                        isChecked
                          ? "bg-rose-50 border-rose-200"
                          : "bg-slate-50 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center space-x-3 flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} // handled by parent div
                          className="w-4 h-4 accent-rose-600 rounded"
                        />
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center space-x-2 text-xs">
                            <span className="font-mono text-slate-800 font-bold">{rec.date}</span>
                            <span className="px-2 py-0.2 rounded bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
                              {rec.model}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 truncate">{rec.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">{rec.description}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setConfirmModalConfig({
                            isOpen: true,
                            title: "刪除改裝紀錄",
                            message: `確定要刪除「${rec.title}」這筆紀錄嗎？此動作將從資料庫中永久移除。`,
                            onConfirm: async () => {
                              await onDeleteRecord(rec.id);
                              showToast(`已成功刪除「${rec.title}」紀錄`);
                            },
                          });
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="單筆刪除"
                      >
                        <Trash2 className="w-4 h-4 text-rose-500" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Render Custom Confirm Modal */}
      <ConfirmModal
        isOpen={confirmModalConfig.isOpen}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        onConfirm={confirmModalConfig.onConfirm}
        onClose={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

