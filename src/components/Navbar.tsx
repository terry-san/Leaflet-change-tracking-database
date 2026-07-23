import React from "react";
import {
  Database,
  PlusCircle,
  Clock,
  Search,
  Settings,
  ShieldCheck,
  Cpu,
  Layers,
  Sparkles
} from "lucide-react";

interface NavbarProps {
  activeTab: "upload" | "timeline" | "search" | "admin";
  setActiveTab: (tab: "upload" | "timeline" | "search" | "admin") => void;
  totalRecordsCount: number;
  totalModelsCount: number;
  totalTagsCount: number;
  isFirebaseConnected: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  totalRecordsCount,
  totalModelsCount,
  totalTagsCount,
  isFirebaseConnected,
}) => {
  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 text-slate-800 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & App Title */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab("timeline")}>
            <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-600/20">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-lg tracking-tight text-slate-900">
                  LEAFLET
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  修改回憶資料庫
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                機種變更紀錄 • AI 智慧辨識 • 時間軸視覺化
              </p>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="hidden md:flex items-center space-x-4 text-xs text-slate-600 bg-slate-50 px-3.5 py-1.5 rounded-lg border border-slate-200">
            <div className="flex items-center space-x-1.5">
              <Database className="w-3.5 h-3.5 text-indigo-600" />
              <span>紀錄: <strong className="text-slate-900 font-bold">{totalRecordsCount}</strong> 筆</span>
            </div>
            <div className="h-3 w-px bg-slate-200" />
            <div className="flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>機種: <strong className="text-slate-900 font-bold">{totalModelsCount}</strong> 種</span>
            </div>
            <div className="h-3 w-px bg-slate-200" />
            <div className="flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>標籤: <strong className="text-slate-900 font-bold">{totalTagsCount}</strong> 個</span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center space-x-1 sm:space-x-2">
            <button
              id="nav-tab-upload"
              onClick={() => setActiveTab("upload")}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === "upload"
                  ? "bg-slate-900 text-white shadow-sm font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>新增與分析</span>
            </button>

            <button
              id="nav-tab-timeline"
              onClick={() => setActiveTab("timeline")}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === "timeline"
                  ? "bg-slate-900 text-white shadow-sm font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>時間軸 Dashboard</span>
            </button>

            <button
              id="nav-tab-search"
              onClick={() => setActiveTab("search")}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === "search"
                  ? "bg-slate-900 text-white shadow-sm font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Search className="w-4 h-4" />
              <span>搜尋檢索</span>
            </button>

            <button
              id="nav-tab-admin"
              onClick={() => setActiveTab("admin")}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === "admin"
                  ? "bg-slate-900 text-white shadow-sm font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>後台管理</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Sub-bar for Firebase Cloud Connection Status */}
      <div className="bg-slate-50 border-t border-slate-200 px-4 py-1 text-[11px] text-slate-500 flex items-center justify-between">
        <div className="flex items-center space-x-2 max-w-7xl mx-auto w-full justify-between">
          <div className="flex items-center space-x-2">
            <span className="flex h-2 w-2 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isFirebaseConnected ? "bg-emerald-400" : "bg-amber-400"} opacity-75`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isFirebaseConnected ? "bg-emerald-500" : "bg-amber-500"}`}></span>
            </span>
            <span className="text-slate-600">
              Firebase 雲端資料庫: <strong className={isFirebaseConnected ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}>
                {isFirebaseConnected ? "即時同步連線中 (Firestore)" : "本機快取備份 (已啟用自動同步)"}
              </strong>
            </span>
          </div>
          <div className="hidden sm:flex items-center space-x-3 text-slate-500">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>已部署 Firebase 安全規則</span>
            </span>
            <span>•</span>
            <span>專案: astral-grid-z8gvj</span>
          </div>
        </div>
      </div>
    </header>
  );
};
