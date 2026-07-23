import React, { useState, useMemo } from "react";
import {
  Clock,
  Search,
  Filter,
  Calendar,
  Cpu,
  Tag,
  ChevronRight,
  ChevronDown,
  BarChart3,
  TrendingUp,
  Layers,
  Sparkles,
  Edit3,
  Trash2,
  ExternalLink,
  X,
  Plus,
  CheckCircle2,
  Info
} from "lucide-react";
import { ModificationRecord, CustomTag } from "../types";
import { ConfirmModal } from "./ConfirmModal";

interface TimelineDashboardProps {
  records: ModificationRecord[];
  customTags: CustomTag[];
  onEditRecord: (record: ModificationRecord) => void;
  onDeleteRecord: (id: string) => void;
  onNavigateToUpload: () => void;
  isAdminLoggedIn?: boolean;
}

export const TimelineDashboard: React.FC<TimelineDashboardProps> = ({
  records,
  customTags,
  onEditRecord,
  onDeleteRecord,
  onNavigateToUpload,
  isAdminLoggedIn = false,
}) => {
  // Filter States
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModel, setSelectedModel] = useState<string>("ALL");
  const [selectedTag, setSelectedTag] = useState<string>("ALL");
  const [dateRangeFilter, setDateRangeFilter] = useState<"ALL" | "THIS_YEAR" | "90_DAYS" | "30_DAYS">("ALL");

  // Expanded items state
  const [expandedRecordIds, setExpandedRecordIds] = useState<Record<string, boolean>>({});
  // Selected detail modal
  const [activeModalRecord, setActiveModalRecord] = useState<ModificationRecord | null>(null);
  // Delete confirm target
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  // Extract all unique models available in records
  const allModels = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.model) set.add(r.model);
    });
    return Array.from(set).sort();
  }, [records]);

  // Extract all unique tags
  const allTags = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (Array.isArray(r.tags)) {
        r.tags.forEach((t) => set.add(t));
      }
    });
    return Array.from(set).sort();
  }, [records]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      // Keyword search
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchTitle = rec.title.toLowerCase().includes(term);
        const matchModel = rec.model.toLowerCase().includes(term);
        const matchDesc = rec.description.toLowerCase().includes(term);
        const matchDate = rec.date.includes(term);
        const matchTag = rec.tags.some((t) => t.toLowerCase().includes(term));
        if (!matchTitle && !matchModel && !matchDesc && !matchDate && !matchTag) {
          return false;
        }
      }

      // Model filter
      if (selectedModel !== "ALL" && rec.model !== selectedModel) {
        return false;
      }

      // Tag filter
      if (selectedTag !== "ALL" && !rec.tags.includes(selectedTag)) {
        return false;
      }

      // Date range filter
      if (dateRangeFilter !== "ALL") {
        const recDate = new Date(rec.date);
        const now = new Date();
        if (dateRangeFilter === "THIS_YEAR") {
          if (recDate.getFullYear() !== now.getFullYear()) return false;
        } else if (dateRangeFilter === "90_DAYS") {
          const diffDays = (now.getTime() - recDate.getTime()) / (1000 * 3600 * 24);
          if (diffDays > 90) return false;
        } else if (dateRangeFilter === "30_DAYS") {
          const diffDays = (now.getTime() - recDate.getTime()) / (1000 * 3600 * 24);
          if (diffDays > 30) return false;
        }
      }

      return true;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [records, searchTerm, selectedModel, selectedTag, dateRangeFilter]);

  // Visual Statistics Calculations
  const modelStats = useMemo(() => {
    const map: Record<string, number> = {};
    filteredRecords.forEach((r) => {
      map[r.model] = (map[r.model] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredRecords]);

  const tagStats = useMemo(() => {
    const map: Record<string, number> = {};
    filteredRecords.forEach((r) => {
      r.tags.forEach((t) => {
        map[t] = (map[t] || 0) + 1;
      });
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredRecords]);

  // Group records by Year-Month for timeline sections
  const timelineGroups = useMemo(() => {
    const groups: { monthKey: string; monthTitle: string; items: ModificationRecord[] }[] = [];
    const groupMap = new Map<string, ModificationRecord[]>();

    filteredRecords.forEach((rec) => {
      const d = new Date(rec.date);
      const year = isNaN(d.getFullYear()) ? "2026" : d.getFullYear();
      const month = isNaN(d.getMonth()) ? "07" : String(d.getMonth() + 1).padStart(2, "0");
      const monthKey = `${year}-${month}`;

      if (!groupMap.has(monthKey)) {
        groupMap.set(monthKey, []);
      }
      groupMap.get(monthKey)!.push(rec);
    });

    groupMap.forEach((items, monthKey) => {
      const [y, m] = monthKey.split("-");
      groups.push({
        monthKey,
        monthTitle: `${y} 年 ${m} 月`,
        items,
      });
    });

    return groups.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [filteredRecords]);

  const toggleExpand = (id: string) => {
    setExpandedRecordIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Clock className="w-6 h-6 text-indigo-600" />
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Leaflet Change History Dashboard
            </h1>
          </div>
          <p className="text-sm text-slate-500">
            按時間順序自動編排之機種修改歷史軸線，結合資料數據分析與多重篩選功能。
          </p>
        </div>

        <button
          onClick={onNavigateToUpload}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-indigo-600/20 flex items-center space-x-2 transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>新增修改單筆紀錄</span>
        </button>
      </div>

      {/* Analytics Visual Dashboard Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Machine Models Ranking Bar Chart */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-xs font-semibold text-slate-800 flex items-center space-x-1.5">
              <Cpu className="w-4 h-4 text-indigo-600" />
              <span>機種修改頻次排行榜</span>
            </h3>
            <span className="text-[11px] text-slate-400">共 {allModels.length} 種</span>
          </div>

          <div className="space-y-2 pt-1">
            {modelStats.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">尚無符合紀錄</p>
            ) : (
              modelStats.slice(0, 4).map(([model, count]) => {
                const maxCount = modelStats[0][1] || 1;
                const percentage = Math.round((count / maxCount) * 100);
                return (
                  <div key={model} className="space-y-1 text-xs">
                    <div className="flex justify-between text-slate-700">
                      <span className="font-medium truncate max-w-[180px]">{model}</span>
                      <span className="text-indigo-600 font-bold">{count} 筆</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Card 2: Top Tag Breakdown */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-xs font-semibold text-slate-800 flex items-center space-x-1.5">
              <Tag className="w-4 h-4 text-emerald-600" />
              <span>主要修改領域標籤分布</span>
            </h3>
            <span className="text-[11px] text-slate-400">類別統計</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {tagStats.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center w-full">無標籤數據</p>
            ) : (
              tagStats.map(([tagName, count]) => (
                <div
                  key={tagName}
                  onClick={() => setSelectedTag(selectedTag === tagName ? "ALL" : tagName)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition flex items-center space-x-1.5 ${
                    selectedTag === tagName
                      ? "bg-indigo-600 text-white border-indigo-600 font-bold shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-400"
                  }`}
                >
                  <span>{tagName}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${selectedTag === tagName ? "bg-indigo-700 text-white" : "bg-slate-200 text-slate-700"}`}>
                    {count}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Card 3: Timeline Summary Overview */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h3 className="text-xs font-semibold text-slate-800 flex items-center space-x-1.5">
                <BarChart3 className="w-4 h-4 text-amber-600" />
                <span>資料庫總覽統計</span>
              </h3>
              <span className="text-[11px] text-emerald-600 font-semibold">即時雲端同步</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <p className="text-[11px] text-slate-500">目前顯示比數</p>
                <p className="text-2xl font-black text-indigo-600">{filteredRecords.length}</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <p className="text-[11px] text-slate-500">涵蓋時間跨度</p>
                <p className="text-xs font-bold text-slate-800 mt-1">
                  {filteredRecords.length > 0
                    ? `${filteredRecords[filteredRecords.length - 1].date.slice(0, 7)} ~ ${filteredRecords[0].date.slice(0, 7)}`
                    : "無資料"}
                </p>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 flex items-center space-x-1 pt-2">
            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>點擊標籤或機種可快速過濾時間軸圖表記錄</span>
          </p>
        </div>
      </div>

      {/* Interactive Filter Control Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Keyword search input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="搜尋關鍵字 (例如：MCU、韌體、LF-2000、電容、2026)..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-2 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Model Filter */}
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500 shrink-0 flex items-center space-x-1">
              <Cpu className="w-3.5 h-3.5 text-indigo-600" />
              <span>機種:</span>
            </span>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:bg-white focus:border-indigo-500"
            >
              <option value="ALL">全部機種 ({records.length})</option>
              {allModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Tag Filter */}
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500 shrink-0 flex items-center space-x-1">
              <Tag className="w-3.5 h-3.5 text-emerald-600" />
              <span>標籤:</span>
            </span>
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:bg-white focus:border-indigo-500"
            >
              <option value="ALL">全部標籤</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Date range filter */}
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              onClick={() => setDateRangeFilter("ALL")}
              className={`px-2.5 py-1 rounded-lg transition ${
                dateRangeFilter === "ALL" ? "bg-white text-slate-900 font-bold shadow-sm" : "text-slate-600"
              }`}
            >
              全部
            </button>
            <button
              onClick={() => setDateRangeFilter("THIS_YEAR")}
              className={`px-2.5 py-1 rounded-lg transition ${
                dateRangeFilter === "THIS_YEAR" ? "bg-white text-slate-900 font-bold shadow-sm" : "text-slate-600"
              }`}
            >
              今年
            </button>
            <button
              onClick={() => setDateRangeFilter("90_DAYS")}
              className={`px-2.5 py-1 rounded-lg transition ${
                dateRangeFilter === "90_DAYS" ? "bg-white text-slate-900 font-bold shadow-sm" : "text-slate-600"
              }`}
            >
              近90天
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {(selectedModel !== "ALL" || selectedTag !== "ALL" || searchTerm || dateRangeFilter !== "ALL") && (
          <div className="flex items-center space-x-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span>使用中篩選：</span>
            {selectedModel !== "ALL" && (
              <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center space-x-1">
                <span>機種: {selectedModel}</span>
                <X className="w-3 h-3 cursor-pointer" onClick={() => setSelectedModel("ALL")} />
              </span>
            )}
            {selectedTag !== "ALL" && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center space-x-1">
                <span>標籤: {selectedTag}</span>
                <X className="w-3 h-3 cursor-pointer" onClick={() => setSelectedTag("ALL")} />
              </span>
            )}
            {searchTerm && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center space-x-1">
                <span>關鍵字: {searchTerm}</span>
                <X className="w-3 h-3 cursor-pointer" onClick={() => setSearchTerm("")} />
              </span>
            )}
            <button
              onClick={() => {
                setSelectedModel("ALL");
                setSelectedTag("ALL");
                setSearchTerm("");
                setDateRangeFilter("ALL");
              }}
              className="text-xs text-slate-500 underline hover:text-slate-900 ml-auto"
            >
              重置全部
            </button>
          </div>
        )}
      </div>

      {/* Chronological Timeline Axis View */}
      <div className="space-y-8">
        {timelineGroups.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4 shadow-sm">
            <Clock className="w-12 h-12 text-slate-300 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-700">查無對應之修改紀錄</h3>
              <p className="text-xs text-slate-400">
                請嘗試清除關鍵字或調整篩選條件，或點擊上方「新增單筆紀錄」建立第一筆資料。
              </p>
            </div>
            <button
              onClick={onNavigateToUpload}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20"
            >
              新增第一筆紀錄
            </button>
          </div>
        ) : (
          timelineGroups.map((group) => (
            <div key={group.monthKey} className="space-y-4">
              {/* Month Group Header */}
              <div className="flex items-center space-x-3">
                <div className="px-3.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold flex items-center space-x-1.5 shadow-sm">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{group.monthTitle}</span>
                </div>
                <div className="h-px bg-slate-200 flex-1" />
                <span className="text-xs text-slate-500 font-medium">{group.items.length} 筆變更</span>
              </div>

              {/* Items along Timeline vertical stem */}
              <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:left-3 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {group.items.map((item) => {
                  const isExpanded = expandedRecordIds[item.id] ?? false;

                  return (
                    <div
                      key={item.id}
                      className="relative bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-5 shadow-sm transition-all group"
                    >
                      {/* Timeline Node Point on Vertical Line */}
                      <div className="absolute -left-[31px] sm:-left-[39px] top-6 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 shadow-sm group-hover:scale-125 transition" />

                      <div className="space-y-3">
                        {/* Record Top Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Date Badge */}
                            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
                              {item.date}
                            </span>

                            {/* Machine Model Badge */}
                            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center space-x-1">
                              <Cpu className="w-3 h-3 text-indigo-600" />
                              <span>{item.model}</span>
                            </span>

                            {/* Tags */}
                            <div className="flex flex-wrap gap-1">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Quick Actions */}
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => setActiveModalRecord(item)}
                              className="p-1.5 rounded-lg bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition border border-slate-200"
                              title="展開詳細資料"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onEditRecord(item)}
                              className="p-1.5 rounded-lg bg-slate-50 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 transition border border-slate-200"
                              title="編輯此筆紀錄"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {isAdminLoggedIn && (
                              <button
                                onClick={() => setConfirmDeleteTarget({ id: item.id, title: item.title })}
                                className="p-1.5 rounded-lg bg-slate-50 text-slate-400 hover:text-rose-600 hover:bg-slate-100 transition border border-slate-200"
                                title="刪除紀錄 (管理者)"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Title & Preview Image */}
                        <div className="flex flex-col sm:flex-row gap-4">
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              onClick={() => setActiveModalRecord(item)}
                              className="w-24 h-24 object-cover rounded-xl border border-slate-200 shrink-0 cursor-pointer hover:opacity-90 transition bg-slate-50"
                            />
                          )}

                          <div className="space-y-2 flex-1">
                            <h3
                              onClick={() => toggleExpand(item.id)}
                              className="text-base font-bold text-slate-900 hover:text-indigo-600 transition cursor-pointer flex items-center space-x-2"
                            >
                              <span>{item.title}</span>
                            </h3>

                            {/* Description text preview or full */}
                            <p
                              className={`text-xs text-slate-600 leading-relaxed ${
                                isExpanded ? "" : "line-clamp-2"
                              }`}
                            >
                              {item.description}
                            </p>

                            {/* Show Expand/Collapse toggle */}
                            <button
                              onClick={() => toggleExpand(item.id)}
                              className="text-[11px] text-indigo-600 hover:underline font-semibold flex items-center space-x-1 pt-1"
                            >
                              <span>{isExpanded ? "收起全文" : "閱讀完整備註與測試細節"}</span>
                              {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            </button>
                          </div>
                        </div>

                        {/* Footer author stamp */}
                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                          <span>記錄人員: {item.author || "工程人員"}</span>
                          <span>建立時間: {new Date(item.createdAt).toLocaleDateString("zh-TW")}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Detail Modal Viewer Popup */}
      {activeModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl space-y-4 p-6 relative max-h-[90vh] overflow-y-auto text-slate-900">
            <button
              onClick={() => setActiveModalRecord(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                {activeModalRecord.date} • {activeModalRecord.model}
              </span>
              <h2 className="text-xl font-bold text-slate-900 pt-1">{activeModalRecord.title}</h2>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeModalRecord.tags.map((t) => (
                <span key={t} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold">
                  {t}
                </span>
              ))}
            </div>

            {activeModalRecord.imageUrl && (
              <img
                src={activeModalRecord.imageUrl}
                alt={activeModalRecord.title}
                className="w-full max-h-80 object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            )}

            <div className="space-y-1.5 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <h4 className="text-xs font-bold text-slate-700">詳細修改內容：</h4>
              <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {activeModalRecord.description}
              </p>
            </div>

            {activeModalRecord.originalInput && (
              <div className="space-y-1 bg-slate-50/80 p-3 rounded-xl border border-slate-200 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">原始貼入內容或 AI 辨識稿：</span>
                <p className="font-mono text-[11px] pt-1 text-slate-600">
                  {activeModalRecord.originalInput}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100">
              <span>紀錄 ID: {activeModalRecord.id}</span>
              <button
                onClick={() => {
                  const item = activeModalRecord;
                  setActiveModalRecord(null);
                  onEditRecord(item);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-600/20"
              >
                編輯此紀錄
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirm Modal for Delete */}
      <ConfirmModal
        isOpen={!!confirmDeleteTarget}
        title="刪除改裝紀錄"
        message={`確定要刪除「${confirmDeleteTarget?.title || ""}」這筆紀錄嗎？此動作將從資料庫中永久刪除。`}
        onConfirm={() => {
          if (confirmDeleteTarget) {
            onDeleteRecord(confirmDeleteTarget.id);
          }
        }}
        onClose={() => setConfirmDeleteTarget(null)}
      />
    </div>
  );
};
