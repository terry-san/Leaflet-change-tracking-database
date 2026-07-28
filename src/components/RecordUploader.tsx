import React, { useState, useEffect } from "react";
import {
  FileText,
  Image as ImageIcon,
  Camera,
  Sparkles,
  Check,
  Plus,
  Trash2,
  Calendar,
  Cpu,
  Tag,
  AlertCircle,
  Save,
  Clock,
  Clipboard,
  Upload,
  ArrowRight,
  RefreshCw,
  Key,
  Info
} from "lucide-react";
import { CustomTag, ModificationRecord } from "../types";
import { CameraModal } from "./CameraModal";
import { analyzeWithClientGemini } from "../lib/geminiAnalysis";

interface RecordUploaderProps {
  customTags: CustomTag[];
  existingModels: string[];
  onSaveRecord: (record: Omit<ModificationRecord, "id" | "createdAt">) => Promise<string>;
  onNavigateToTimeline: () => void;
}

export const RecordUploader: React.FC<RecordUploaderProps> = ({
  customTags,
  existingModels,
  onSaveRecord,
  onNavigateToTimeline,
}) => {
  const [inputMode, setInputMode] = useState<"text" | "image">("text");
  const [pastedText, setPastedText] = useState("");
  const [selectedImageBase64, setSelectedImageBase64] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  // AI Analysis states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisNotice, setAnalysisNotice] = useState<string | null>(null);
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    return localStorage.getItem("user_gemini_api_key") || "";
  });
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState("");

  // Form State (Editable draft result)
  const [draftDate, setDraftDate] = useState(new Date().toISOString().split("T")[0]);
  const [draftModel, setDraftModel] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState("");
  const [authorName, setAuthorName] = useState("");

  // Success indicator
  const [isSavedSuccess, setIsSavedSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Helper to compress image base64 down to max 1024px and JPEG quality
  const compressImageBase64 = (dataUrl: string, maxDim = 1024, quality = 0.8): Promise<string> => {
    return new Promise((resolve) => {
      if (!dataUrl || !dataUrl.startsWith("data:image")) {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  // Global Paste handler for image / text pasting
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf("image") !== -1) {
          const blob = item.getAsFile();
          if (blob) {
            const reader = new FileReader();
            reader.onload = async (evt) => {
              const base64 = evt.target?.result as string;
              if (base64) {
                const compressed = await compressImageBase64(base64);
                setSelectedImageBase64(compressed);
                setInputMode("image");
              }
            };
            reader.readAsDataURL(blob);
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const base64 = evt.target?.result as string;
        if (base64) {
          const compressed = await compressImageBase64(base64);
          setSelectedImageBase64(compressed);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const base64 = evt.target?.result as string;
        if (base64) {
          const compressed = await compressImageBase64(base64);
          setSelectedImageBase64(compressed);
          setInputMode("image");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Call Gemini API (Server-Side or Client-Side / Local Parsing fallback for GitHub Pages)
  const handleStartAnalysis = async () => {
    if (!pastedText && !selectedImageBase64) {
      setAnalysisError("請先輸入文字或提供照片紀錄！");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisNotice(null);
    setIsSavedSuccess(false);

    try {
      let processedImage = selectedImageBase64;
      if (processedImage) {
        processedImage = await compressImageBase64(processedImage, 1024, 0.8);
      }

      const customTagNames = customTags.map((t) => t.name);
      let data: any = null;

      const activeApiKey = geminiApiKey || ((import.meta as any).env?.VITE_GEMINI_API_KEY as string) || "";

      // Step 1: Try server endpoint first
      let serverSuccess = false;
      try {
        const payload: any = {
          text: pastedText,
          customTags: customTagNames,
        };

        if (processedImage) {
          payload.imageBase64 = processedImage;
          const mimeMatch = processedImage.match(/^data:(image\/\w+);base64,/);
          payload.mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
        }

        const res = await fetch("/api/analyze-modification", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        const responseText = await res.text();
        const trimmedResp = responseText.trim().toLowerCase();

        if (res.ok && !trimmedResp.startsWith("<!doctype") && !trimmedResp.startsWith("<html")) {
          const json = JSON.parse(responseText);
          if (json.success && json.data) {
            data = json.data;
            serverSuccess = true;
          }
        }
      } catch (serverErr) {
        console.warn("Server API not available (e.g. GitHub Pages static host):", serverErr);
      }

      // Step 2: Fallback to Client Gemini if server API unavailable (e.g. GitHub Pages)
      if (!serverSuccess) {
        if (activeApiKey) {
          try {
            const mimeMatch = processedImage ? processedImage.match(/^data:(image\/\w+);base64,/) : null;
            const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
            data = await analyzeWithClientGemini(
              activeApiKey,
              pastedText,
              processedImage || undefined,
              mimeType,
              customTagNames
            );
            setAnalysisNotice("✨ 已透過 Gemini API 完成圖文分析與結構化！");
          } catch (clientGeminiErr: any) {
            console.error("Client Gemini analysis error:", clientGeminiErr);
            throw new Error(
              `Gemini API 分析失敗：${clientGeminiErr?.message || "請檢查 API Key 是否有效或配額是否足夠。"}`
            );
          }
        } else {
          // No API key provided for static environment
          throw new Error(
            "無法連接後端 Node.js API 伺服器 (若專案部署於 GitHub Pages 等靜態網域)。請點擊下方輸入 Gemini API Key 以啟用前端 AI 分析。"
          );
        }
      }

      if (data) {
        setDraftDate(data.date || new Date().toISOString().split("T")[0]);
        setDraftModel(data.model || "LEAFLET 通用機種");
        setDraftTitle(data.title || "修改紀錄");
        setDraftDescription(data.description || pastedText || "修改內容處理");
        setDraftTags(Array.isArray(data.tags) ? data.tags : ["設備維修"]);
      }
    } catch (err: any) {
      console.error("Analysis failed:", err);
      setAnalysisError(err.message || "分析過程發生失敗，請檢查網路連線或重試。");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleToggleTag = (tagName: string) => {
    if (draftTags.includes(tagName)) {
      setDraftTags(draftTags.filter((t) => t !== tagName));
    } else {
      setDraftTags([...draftTags, tagName]);
    }
  };

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim();
    if (trimmed && !draftTags.includes(trimmed)) {
      setDraftTags([...draftTags, trimmed]);
      setCustomTagInput("");
    }
  };

  const handleSave = async () => {
    if (!draftModel.trim()) {
      setAnalysisError("請填寫或選擇機種名稱 (必須包括機種)");
      return;
    }
    if (!draftDescription.trim()) {
      setAnalysisError("請填寫大致修改內容 (內容不可為空)");
      return;
    }

    setIsSaving(true);
    setAnalysisError(null);

    try {
      await onSaveRecord({
        date: draftDate,
        model: draftModel.trim(),
        title: draftTitle.trim() || `${draftModel.trim()} 修改紀錄`,
        description: draftDescription.trim(),
        tags: draftTags.length > 0 ? draftTags : ["一般修改"],
        imageUrl: selectedImageBase64 || null,
        originalInput: pastedText || "圖片解析單筆資料",
        author: authorName,
      });

      setIsSavedSuccess(true);
      setTimeout(() => {
        setIsSavedSuccess(false);
      }, 4000);
    } catch (err: any) {
      console.error("Save record failed:", err);
      setAnalysisError("儲存至 Firebase 雲端時發生錯誤：" + (err?.message || "請重試"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Page Title & Intro */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
                <Sparkles className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                新增與 AI 智慧解析修改紀錄
              </h1>
            </div>
            <p className="text-sm text-slate-600">
              您可以直接貼入文字備註、剪貼簿圖片、選擇檔案或用相機拍攝照片。AI 系統將自動擷取日期、機種名稱、修改細節並進行分類歸籤。
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Input Methods (Image/Text/Camera) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-800 flex items-center space-x-2">
                <span>選擇輸入來源</span>
                <span className="text-xs text-slate-400 font-normal">(可直接 Ctrl+V 貼上圖片)</span>
              </h2>

              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
                <button
                  onClick={() => setInputMode("text")}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center space-x-1 font-medium ${
                    inputMode === "text"
                      ? "bg-white text-slate-900 font-bold shadow-sm"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>貼入文字</span>
                </button>
                <button
                  onClick={() => setInputMode("image")}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center space-x-1 font-medium ${
                    inputMode === "image"
                      ? "bg-white text-slate-900 font-bold shadow-sm"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>圖片/照片</span>
                </button>
              </div>
            </div>

            {/* Mode 1: Text Input */}
            {inputMode === "text" && (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-600">
                  貼入文字或圖片：
                </label>
                <textarea
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder=""
                  rows={6}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 transition resize-none"
                />
              </div>
            )}

            {/* Mode 2: Image Upload / Paste / Drop */}
            {inputMode === "image" && (
              <div className="space-y-3">
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  className="border-2 border-dashed border-slate-200 hover:border-indigo-400 bg-slate-50 rounded-2xl p-4 text-center transition cursor-pointer relative group"
                >
                  {selectedImageBase64 ? (
                    <div className="relative group/img">
                      <img
                        src={selectedImageBase64}
                        alt="選擇的修改圖片"
                        className="max-h-56 mx-auto rounded-xl object-contain border border-slate-200 bg-white"
                      />
                      <button
                        onClick={() => setSelectedImageBase64(null)}
                        className="absolute top-2 right-2 p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition shadow"
                        title="移除圖片"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="py-6 space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto group-hover:scale-105 transition border border-indigo-100">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-slate-700">
                          點擊上傳或拖曳圖片至此處
                        </p>
                        <p className="text-[11px] text-slate-400">
                          或直接按 <kbd className="px-1.5 py-0.5 rounded bg-slate-200 font-mono text-slate-700">Ctrl + V</kbd> 貼上螢幕截圖
                        </p>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileSelect}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                {/* Optional description for image */}
                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    圖片補充備註 (可選)：
                  </label>
                  <input
                    type="text"
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="補充說明（例如：換下的損壞零件照片）"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            {/* Camera Capture Trigger */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => setIsCameraOpen(true)}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-indigo-700 font-semibold text-xs flex items-center justify-center space-x-2 transition shadow-sm"
              >
                <Camera className="w-4 h-4 text-indigo-600" />
                <span>開啟相機拍攝現場照片</span>
              </button>
            </div>

            {/* AI Analyze Trigger Button */}
            <button
              onClick={handleStartAnalysis}
              disabled={isAnalyzing || (!pastedText && !selectedImageBase64)}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 flex items-center justify-center space-x-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Gemini AI 正在分析資料中...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-white" />
                  <span>開始 AI 智慧分析與結構化</span>
                </>
              )}
            </button>

            {analysisNotice && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1.5 leading-relaxed">
                <div className="flex items-start space-x-2">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-900">{analysisNotice}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setTempApiKey(geminiApiKey);
                        setShowApiKeyModal(true);
                      }}
                      className="text-indigo-700 hover:text-indigo-900 font-bold underline flex items-center space-x-1"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>{geminiApiKey ? "修改 Gemini API Key" : "點此設定 Gemini API Key (支援靜態網頁 AI 分析)"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Quick API Key Setup button if no notice yet */}
            {!analysisNotice && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setTempApiKey(geminiApiKey);
                    setShowApiKeyModal(true);
                  }}
                  className="text-[11px] text-slate-500 hover:text-indigo-600 font-medium flex items-center space-x-1 transition"
                >
                  <Key className="w-3 h-3" />
                  <span>{geminiApiKey ? "已設定靜態 Gemini Key" : "靜態部署 Gemini API Key 設定"}</span>
                </button>
              </div>
            )}

            {analysisError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{analysisError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Editable Draft Result & Save Card */}
        <div className="lg:col-span-7">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6 relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-slate-900 flex items-center space-x-2">
                  <span>單筆修改資料確認與修訂</span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                    可手動修改
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  請確認 AI 自動解析出的日期、機種與標籤，無誤後存檔至 Firebase。
                </p>
              </div>

              {isSavedSuccess && (
                <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold animate-bounce">
                  <Check className="w-4 h-4" />
                  <span>成功存入 Firebase！</span>
                </div>
              )}
            </div>

            {/* Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>修改日期 (YYYY-MM-DD) *</span>
                </label>
                <input
                  type="date"
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              {/* Model */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 flex items-center space-x-1.5">
                  <Cpu className="w-3.5 h-3.5 text-indigo-600" />
                  <span>機種名稱 (必須包含機種) *</span>
                </label>
                <input
                  type="text"
                  value={draftModel}
                  onChange={(e) => setDraftModel(e.target.value)}
                  placeholder="例如：LEAFLET LF-2000 Pro"
                  list="models-list"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
                />
                <datalist id="models-list">
                  {existingModels.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                修改簡短標題
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder=""
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>

            {/* Description (大致修改內容) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                大致修改內容與備註細節 *
              </label>
              <textarea
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                rows={5}
                placeholder=""
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 transition resize-none"
              />
            </div>

            {/* Tag Selection & Custom Tag Input */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-700 flex items-center justify-between">
                <span className="flex items-center space-x-1.5">
                  <Tag className="w-3.5 h-3.5 text-indigo-600" />
                  <span>自動歸類與選擇標籤 (允許重新歸類)</span>
                </span>
                <span className="text-[11px] text-slate-500">已選 {draftTags.length} 個</span>
              </label>

              {/* Tag Badges Choice */}
              <div className="flex flex-wrap gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                {customTags.map((tag) => {
                  const isSelected = draftTags.includes(tag.name);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => handleToggleTag(tag.name)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition flex items-center space-x-1 border ${
                        isSelected
                          ? "bg-indigo-600 text-white border-indigo-600 font-bold shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      <span>{tag.name}</span>
                    </button>
                  );
                })}

                {/* Show any extra non-standard draft tags */}
                {draftTags
                  .filter((t) => !customTags.some((ct) => ct.name === t))
                  .map((extraTag) => (
                    <button
                      key={extraTag}
                      type="button"
                      onClick={() => handleToggleTag(extraTag)}
                      className="px-3 py-1 rounded-lg text-xs font-bold bg-indigo-600 text-white border border-indigo-600 flex items-center space-x-1"
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>{extraTag}</span>
                    </button>
                  ))}
              </div>

              {/* Quick Custom Tag Adding */}
              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddCustomTag())}
                  placeholder="輸入自訂標籤名稱並 Enter..."
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 flex-1"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTag}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium transition flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增標籤</span>
                </button>
              </div>
            </div>

            {/* Image Preview thumbnail inside form */}
            {selectedImageBase64 && (
              <div className="flex items-center space-x-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <img
                  src={selectedImageBase64}
                  alt="預覽圖片"
                  className="w-16 h-16 object-cover rounded-lg border border-slate-200 bg-white"
                />
                <div className="text-xs text-slate-700 space-y-0.5 flex-1">
                  <p className="font-medium text-slate-900">已附加現場修改照片</p>
                  <p className="text-[11px] text-slate-500">將作為圖片附件同步保存於 Firebase 資料庫</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedImageBase64(null)}
                  className="text-xs text-rose-600 hover:text-rose-700 px-2.5 py-1 rounded bg-white border border-slate-200 font-medium"
                >
                  移除圖片
                </button>
              </div>
            )}

            {/* Author field */}
            <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
              <span className="flex items-center space-x-1.5">
                <span>紀錄建立者:</span>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-800 text-xs w-32 focus:outline-none focus:border-indigo-500"
                />
              </span>

              <span>狀態: 準備儲存</span>
            </div>

            {/* Final Save to Firebase Button */}
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="w-full sm:w-auto px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 flex items-center justify-center space-x-2 transition disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>正在同步至 Firebase 雲端...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-white" />
                    <span>確認並存檔成單筆紀錄</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Camera Modal Popup */}
      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={async (img) => {
          const compressed = await compressImageBase64(img);
          setSelectedImageBase64(compressed);
          setInputMode("image");
        }}
      />

      {/* Gemini API Key Modal Popup */}
      {showApiKeyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                <Key className="w-5 h-5 text-indigo-600" />
                <span>設定 Gemini API Key (靜態部署)</span>
              </h3>
              <button
                onClick={() => setShowApiKeyModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              若您將網站部署至 GitHub Pages 等靜態託管環境，可以在此輸入您的 Google Gemini API Key。儲存後系統將會在瀏覽器端直接調用 Gemini AI 進行圖文分析。
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Gemini API Key:
              </label>
              <input
                type="password"
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem("user_gemini_api_key");
                  setGeminiApiKey("");
                  setShowApiKeyModal(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 transition"
              >
                清除 API Key
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = tempApiKey.trim();
                  localStorage.setItem("user_gemini_api_key", trimmed);
                  setGeminiApiKey(trimmed);
                  setShowApiKeyModal(false);
                }}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm"
              >
                儲存設定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
