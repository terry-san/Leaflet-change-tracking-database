import React, { useState, useMemo } from "react";
import {
  Search,
  Filter,
  Grid,
  List,
  Table,
  Download,
  Calendar,
  Cpu,
  Tag,
  ExternalLink,
  Edit3,
  Trash2,
  X,
  FileSpreadsheet,
  Check
} from "lucide-react";
import { ModificationRecord } from "../types";
import { ConfirmModal } from "./ConfirmModal";

interface SearchAndListProps {
  records: ModificationRecord[];
  onEditRecord: (record: ModificationRecord) => void;
  onDeleteRecord: (id: string) => void;
  isAdminLoggedIn?: boolean;
}

export const SearchAndList: React.FC<SearchAndListProps> = ({
  records,
  onEditRecord,
  onDeleteRecord,
  isAdminLoggedIn = false,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModel, setSelectedModel] = useState("ALL");
  const [selectedTag, setSelectedTag] = useState("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "table">("table");

  // Selected detail modal
  const [activeModalRecord, setActiveModalRecord] = useState<ModificationRecord | null>(null);
  // Delete confirm target
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const allModels = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => r.model && set.add(r.model));
    return Array.from(set).sort();
  }, [records]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => r.tags?.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [records]);

  const filtered = useMemo(() => {
    return records.filter((rec) => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchTitle = rec.title.toLowerCase().includes(term);
        const matchModel = rec.model.toLowerCase().includes(term);
        const matchDesc = rec.description.toLowerCase().includes(term);
        const matchDate = rec.date.includes(term);
        const matchTags = rec.tags.some((t) => t.toLowerCase().includes(term));
        if (!matchTitle && !matchModel && !matchDesc && !matchDate && !matchTags) return false;
      }

      if (selectedModel !== "ALL" && rec.model !== selectedModel) return false;
      if (selectedTag !== "ALL" && !rec.tags.includes(selectedTag)) return false;

      return true;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [records, searchTerm, selectedModel, selectedTag]);

  // Export records to CSV file
  const exportToCSV = () => {
    if (filtered.length === 0) return;
    const headers = ["日期", "機種名稱", "修改標題", "大致修改內容", "歸類標籤", "記錄人員", "建立時間"];
    const rows = filtered.map((r) => [
      `"${r.date}"`,
      `"${r.model.replace(/"/g, '""')}"`,
      `"${r.title.replace(/"/g, '""')}"`,
      `"${r.description.replace(/"/g, '""')}"`,
      `"${r.tags.join("; ")}"`,
      `"${r.author || ""}"`,
      `"${r.createdAt}"`,
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `LEAFLET_Modification_Records_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center space-x-2">
            <Search className="w-6 h-6 text-indigo-600" />
            <span>全文字關鍵字搜尋與歷史表格列表</span>
          </h1>
          <p className="text-sm text-slate-500">
            支援對機種名稱、修改細節描述、歸類標籤與日期的全文即時檢索，並可匯出為 CSV/Excel 表格。
          </p>
        </div>

        <button
          onClick={exportToCSV}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm rounded-xl flex items-center space-x-2 transition shrink-0 shadow-sm"
        >
          <FileSpreadsheet className="w-4 h-4 text-white" />
          <span>匯出搜尋結果 CSV</span>
        </button>
      </div>

      {/* Control Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="輸入關鍵字進行快速比對（例：LF-3000、電容、韌體、2026）..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500"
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

          <div className="flex items-center space-x-3">
            {/* Model Filter */}
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 rounded-xl px-3 py-2.5 focus:outline-none focus:bg-white focus:border-indigo-500"
            >
              <option value="ALL">全部機種</option>
              {allModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {/* Tag Filter */}
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 rounded-xl px-3 py-2.5 focus:outline-none focus:bg-white focus:border-indigo-500"
            >
              <option value="ALL">全部標籤</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* View Mode Toggle */}
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setViewMode("table")}
                className={`p-2 rounded-lg transition ${
                  viewMode === "table" ? "bg-white text-slate-900 font-bold shadow-sm" : "text-slate-500 hover:text-slate-900"
                }`}
                title="表格檢視"
              >
                <Table className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg transition ${
                  viewMode === "grid" ? "bg-white text-slate-900 font-bold shadow-sm" : "text-slate-500 hover:text-slate-900"
                }`}
                title="網格卡片檢視"
              >
                <Grid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-2">
          <span>共找到 <strong className="text-indigo-600 font-bold">{filtered.length}</strong> 筆相關資料</span>
          <span>按修改日期由新至舊排序</span>
        </div>
      </div>

      {/* Data Presentation */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-sm">
          搜尋條件無比對結果，請更換關鍵字再試。
        </div>
      ) : viewMode === "table" ? (
        /* Table View */
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-800">
              <thead className="bg-slate-50 text-slate-700 text-xs font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">修改日期</th>
                  <th className="py-3.5 px-4">機種代碼/名稱</th>
                  <th className="py-3.5 px-4">標題與簡述</th>
                  <th className="py-3.5 px-4">歸類標籤</th>
                  <th className="py-3.5 px-4">照片</th>
                  <th className="py-3.5 px-4 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-mono text-slate-900 font-bold whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                        {item.model}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="font-bold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-600 line-clamp-1">{item.description}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {item.tags.map((t) => (
                          <span key={t} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt="預覽"
                          onClick={() => setActiveModalRecord(item)}
                          className="w-10 h-10 object-cover rounded-lg border border-slate-200 cursor-pointer hover:scale-105 transition bg-slate-50"
                        />
                      ) : (
                        <span className="text-slate-300 text-xs">無</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => setActiveModalRecord(item)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition border border-slate-200"
                          title="查看詳情"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onEditRecord(item)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition border border-slate-200"
                          title="編輯"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {isAdminLoggedIn && (
                          <button
                            onClick={() => setConfirmDeleteTarget({ id: item.id, title: item.title })}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition border border-slate-200"
                            title="刪除 (管理者)"
                          >
                            <Trash2 className="w-4 h-4 text-rose-500" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Grid Card View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between transition"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-800 font-bold bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                    {item.date}
                  </span>
                  <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                    {item.model}
                  </span>
                </div>

                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    onClick={() => setActiveModalRecord(item)}
                    className="w-full h-36 object-cover rounded-xl border border-slate-200 cursor-pointer bg-slate-50"
                  />
                )}

                <div>
                  <h3 className="font-bold text-slate-900 text-base leading-snug">{item.title}</h3>
                  <p className="text-xs text-slate-600 line-clamp-3 pt-1">{item.description}</p>
                </div>

                <div className="flex flex-wrap gap-1">
                  {item.tags.map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
                <span>{item.author || "工程員"}</span>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setActiveModalRecord(item)}
                    className="text-indigo-600 hover:underline font-semibold"
                  >
                    查看詳情
                  </button>
                  <button
                    onClick={() => onEditRecord(item)}
                    className="text-slate-600 hover:text-slate-900"
                  >
                    編輯
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal detail */}
      {activeModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 relative max-h-[90vh] overflow-y-auto text-slate-900">
            <button
              onClick={() => setActiveModalRecord(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
              {activeModalRecord.date} • {activeModalRecord.model}
            </span>
            <h2 className="text-xl font-bold text-slate-900">{activeModalRecord.title}</h2>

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
                className="w-full max-h-72 object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            )}

            <div className="space-y-1 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <h4 className="text-xs font-bold text-slate-700">大致修改內容：</h4>
              <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {activeModalRecord.description}
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setActiveModalRecord(null)}
                className="px-5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-medium text-xs rounded-xl"
              >
                關閉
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
