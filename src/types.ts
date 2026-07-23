export interface ModificationRecord {
  id: string;
  date: string; // YYYY-MM-DD
  model: string; // 機種 (e.g. LF-3000, Leaflet X1)
  title: string; // 標題
  description: string; // 大致修改內容
  tags: string[]; // 歸類標籤
  imageUrl?: string | null; // 圖片 Base64 或 URL
  originalInput?: string; // 原始貼入文字或備註
  createdAt: string; // ISO string
  updatedAt?: string; // ISO string
  author?: string;
}

export interface CustomTag {
  id: string;
  name: string;
  color: string; // Tailwind color class or hex string
  description?: string;
  createdAt: string;
}

export interface AnalysisResult {
  date: string;
  model: string;
  title: string;
  description: string;
  tags: string[];
  confidence?: number;
}

export const DEFAULT_TAGS: CustomTag[] = [
  { id: "tag-1", name: "韌體更新", color: "bg-blue-100 text-blue-800 border-blue-300", createdAt: new Date().toISOString() },
  { id: "tag-2", name: "機構調整", color: "bg-emerald-100 text-emerald-800 border-emerald-300", createdAt: new Date().toISOString() },
  { id: "tag-3", name: "PCB修改", color: "bg-purple-100 text-purple-800 border-purple-300", createdAt: new Date().toISOString() },
  { id: "tag-4", name: "軟體修復", color: "bg-amber-100 text-amber-800 border-amber-300", createdAt: new Date().toISOString() },
  { id: "tag-5", name: "電源模組", color: "bg-rose-100 text-rose-800 border-rose-300", createdAt: new Date().toISOString() },
  { id: "tag-6", name: "感測器校正", color: "bg-indigo-100 text-indigo-800 border-indigo-300", createdAt: new Date().toISOString() },
  { id: "tag-7", name: "馬達維修", color: "bg-cyan-100 text-cyan-800 border-cyan-300", createdAt: new Date().toISOString() },
  { id: "tag-8", name: "預防保養", color: "bg-teal-100 text-teal-800 border-teal-300", createdAt: new Date().toISOString() },
];

export const DEFAULT_MODELS = [
  "LEAFLET LF-1000",
  "LEAFLET LF-2000 Pro",
  "LEAFLET LF-3000 Max",
  "LEAFLET LF-X5 Series",
  "LEAFLET Mini-L1",
  "LEAFLET Custom Alpha",
];
