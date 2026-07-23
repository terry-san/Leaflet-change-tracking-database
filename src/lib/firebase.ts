import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  setDoc,
  getDocs,
  Timestamp,
} from "firebase/firestore";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";
import { ModificationRecord, CustomTag, DEFAULT_TAGS } from "../types";

// Initialize Firebase App safely
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore with custom database ID specified in config
export const db = getFirestore(
  app,
  firebaseConfig.firestoreDatabaseId || "(default)"
);

// Initialize Firebase Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const ADMIN_EMAIL = "kwang0923@gmail.com";

export async function loginWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function loginWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function checkRedirectResult(): Promise<User | null> {
  const result = await getRedirectResult(auth);
  return result ? result.user : null;
}

export async function logoutGoogle(): Promise<void> {
  await firebaseSignOut(auth);
}
export { onAuthStateChanged, type User };

const RECORDS_COLLECTION = "modification_records";
const TAGS_COLLECTION = "custom_tags";

// Initial Demo Records for demonstration and testing if database is empty
export const INITIAL_DEMO_RECORDS: ModificationRecord[] = [
  {
    id: "demo-rec-1",
    date: "2026-07-15",
    model: "LEAFLET LF-2000 Pro",
    title: "微控制器韌體升級至 v3.4.2",
    description: "針對高溫狀態下的感測器數據漂移進行軟體演算法修正，並優化馬達加速曲線以降低機械震動。經過24小時全負載測試無異常。",
    tags: ["韌體更新", "感測器校正"],
    originalInput: "[維修紀錄] LF-2000 Pro 機種於 2026/07/15 進行MCU韌體升級，修正高溫狀態下的感測器漂移問題，測試24小時正常。",
    createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
    author: "工程部 簡工程師",
  },
  {
    id: "demo-rec-2",
    date: "2026-07-02",
    model: "LEAFLET LF-3000 Max",
    title: "主電源模組穩壓電容規格變更",
    description: "將原有的 470uF/35V 電解電容更換為耐高溫高頻固態電容 680uF/50V，解決低溫開機電源突波造成重新開機之現象。",
    tags: ["PCB修改", "電源模組"],
    originalInput: "LF-3000 Max 電源板 capacitor 更換 470uF -> 680uF 固態電容，解決開機突波。",
    createdAt: new Date(Date.now() - 86400000 * 20).toISOString(),
    author: "硬體組 張技師",
  },
  {
    id: "demo-rec-3",
    date: "2026-06-18",
    model: "LEAFLET LF-1000",
    title: "傳動齒輪軸承緊度與機構校正",
    description: "因運轉噪音偏大，拆解傳動機構後發現二號齒輪軸承有些微磨損與間隙過大。更換為 SKF 專用高精密度軸承並重新塗抹矽脂潤滑劑。",
    tags: ["機構調整", "馬達維修", "預防保養"],
    originalInput: "LF-1000 傳動齒輪換裝 SKF 軸承及重新校正機構。",
    createdAt: new Date(Date.now() - 86400000 * 34).toISOString(),
    author: "廠務組 梁工程師",
  },
  {
    id: "demo-rec-4",
    date: "2026-05-20",
    model: "LEAFLET LF-X5 Series",
    title: "人機介面 UI 軟體漏洞修復與通訊協定更新",
    description: "修正 RS-485 連線連線逾時後自動重連機制失敗問題，新增Modbus通訊數據包校驗碼檢測，提升工廠自動化網路連線穩定度。",
    tags: ["軟體修復", "韌體更新"],
    originalInput: "LF-X5 通訊協定軟體修復 Modbus auto reconnect Bug.",
    createdAt: new Date(Date.now() - 86400000 * 62).toISOString(),
    author: "軟體組 陳研發",
  }
];

// Helper: LocalStorage Fallback for offline or fast persistence
const LOCAL_STORAGE_RECORDS_KEY = "leaflet_modification_records_cache";
const LOCAL_STORAGE_TAGS_KEY = "leaflet_custom_tags_cache";

export function getLocalCachedRecords(): ModificationRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_RECORDS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn("LocalStorage load error:", e);
  }
  return INITIAL_DEMO_RECORDS;
}

export function saveLocalCachedRecords(records: ModificationRecord[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_RECORDS_KEY, JSON.stringify(records));
  } catch (e) {
    console.warn("LocalStorage save error:", e);
  }
}

export function getLocalCachedTags(): CustomTag[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_TAGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn("LocalStorage tag load error:", e);
  }
  return DEFAULT_TAGS;
}

export function saveLocalCachedTags(tags: CustomTag[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_TAGS_KEY, JSON.stringify(tags));
  } catch (e) {
    console.warn("LocalStorage tag save error:", e);
  }
}

// Subscribe to Firebase Modification Records in real-time
export function subscribeModificationRecords(
  onSuccess: (records: ModificationRecord[]) => void,
  onError?: (error: any) => void
) {
  try {
    const q = query(collection(db, RECORDS_COLLECTION), orderBy("date", "desc"));
    return onSnapshot(
      q,
      (snapshot) => {
        const records: ModificationRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          records.push({
            id: docSnap.id,
            date: data.date || new Date().toISOString().split("T")[0],
            model: data.model || "通用機種",
            title: data.title || "修改紀錄",
            description: data.description || "",
            tags: Array.isArray(data.tags) ? data.tags : [],
            imageUrl: data.imageUrl || null,
            originalInput: data.originalInput || "",
            createdAt: data.createdAt || new Date().toISOString(),
            updatedAt: data.updatedAt || undefined,
            author: data.author || "系統使用者",
          });
        });

        const hasSeededBefore = localStorage.getItem("leaflet_has_seeded_records_v1");

        if (records.length > 0) {
          localStorage.setItem("leaflet_has_seeded_records_v1", "true");
          saveLocalCachedRecords(records);
          onSuccess(records);
        } else if (!hasSeededBefore) {
          // Only seed initial demo records if brand new database / first run
          localStorage.setItem("leaflet_has_seeded_records_v1", "true");
          seedInitialDemoRecords().then(() => {
            onSuccess(INITIAL_DEMO_RECORDS);
          }).catch(() => {
            onSuccess(getLocalCachedRecords());
          });
        } else {
          // If already seeded before, returning empty array means user deleted all records
          saveLocalCachedRecords([]);
          onSuccess([]);
        }
      },
      (err) => {
        console.error("Firestore records subscription error:", err);
        if (onError) onError(err);
        onSuccess(getLocalCachedRecords());
      }
    );
  } catch (err) {
    console.error("Firestore setup error:", err);
    if (onError) onError(err);
    onSuccess(getLocalCachedRecords());
    return () => {};
  }
}

// Seed initial demo records into Firestore if collection is empty
export async function seedInitialDemoRecords() {
  try {
    for (const rec of INITIAL_DEMO_RECORDS) {
      await setDoc(doc(db, RECORDS_COLLECTION, rec.id), {
        date: rec.date,
        model: rec.model,
        title: rec.title,
        description: rec.description,
        tags: rec.tags,
        imageUrl: rec.imageUrl || null,
        originalInput: rec.originalInput || "",
        createdAt: rec.createdAt,
        author: rec.author,
      });
    }
  } catch (e) {
    console.warn("Seed demo records warning:", e);
  }
}

// Add a single modification record to Firebase Firestore
export async function addModificationRecord(record: Omit<ModificationRecord, "id" | "createdAt">): Promise<string> {
  const newId = `rec_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
  const now = new Date().toISOString();

  const fullRecord: ModificationRecord = {
    ...record,
    id: newId,
    createdAt: now,
  };

  try {
    await setDoc(doc(db, RECORDS_COLLECTION, newId), {
      date: fullRecord.date,
      model: fullRecord.model,
      title: fullRecord.title,
      description: fullRecord.description,
      tags: fullRecord.tags,
      imageUrl: fullRecord.imageUrl || null,
      originalInput: fullRecord.originalInput || "",
      createdAt: fullRecord.createdAt,
      author: fullRecord.author || "使用者",
    });
  } catch (e) {
    console.error("Firestore addRecord error, updating local cache:", e);
  }

  // Always update local cache immediately
  const currentLocal = getLocalCachedRecords();
  const updated = [fullRecord, ...currentLocal.filter(r => r.id !== newId)];
  saveLocalCachedRecords(updated);

  return newId;
}

// Update an existing modification record
export async function updateModificationRecord(id: string, updates: Partial<ModificationRecord>): Promise<void> {
  const now = new Date().toISOString();
  try {
    const docRef = doc(db, RECORDS_COLLECTION, id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: now,
    });
  } catch (e) {
    console.error("Firestore updateRecord error:", e);
  }

  // Update local cache
  const currentLocal = getLocalCachedRecords();
  const updated = currentLocal.map(r => r.id === id ? { ...r, ...updates, updatedAt: now } : r);
  saveLocalCachedRecords(updated);
}

// Delete a modification record from Firebase Firestore
export async function deleteModificationRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, RECORDS_COLLECTION, id));
  } catch (e) {
    console.warn("Firestore deleteRecord direct doc warning:", e);
  }

  try {
    // Fallback search cleanup if doc ID in Firestore was different from record.id field
    const snapshot = await getDocs(collection(db, RECORDS_COLLECTION));
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (docSnap.id === id || data.id === id) {
        deleteDoc(doc(db, RECORDS_COLLECTION, docSnap.id)).catch(() => {});
      }
    });
  } catch (e) {
    console.warn("Firestore deleteRecord query fallback warning:", e);
  }

  // Update local cache
  const currentLocal = getLocalCachedRecords();
  const updated = currentLocal.filter((r) => r.id !== id);
  saveLocalCachedRecords(updated);
}

// Subscribe to Custom Tags in real-time
export function subscribeCustomTags(
  onSuccess: (tags: CustomTag[]) => void,
  onError?: (error: any) => void
) {
  try {
    const q = query(collection(db, TAGS_COLLECTION), orderBy("createdAt", "asc"));
    return onSnapshot(
      q,
      (snapshot) => {
        const tags: CustomTag[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          tags.push({
            id: docSnap.id,
            name: data.name || "未命名標籤",
            color: data.color || "bg-slate-100 text-slate-800 border-slate-300",
            description: data.description || "",
            createdAt: data.createdAt || new Date().toISOString(),
          });
        });

        const hasSeededTagsBefore = localStorage.getItem("leaflet_has_seeded_tags_v1");

        if (tags.length > 0) {
          localStorage.setItem("leaflet_has_seeded_tags_v1", "true");
          saveLocalCachedTags(tags);
          onSuccess(tags);
        } else if (!hasSeededTagsBefore) {
          // Seed default tags if empty on first run
          localStorage.setItem("leaflet_has_seeded_tags_v1", "true");
          seedInitialTags().then(() => {
            onSuccess(DEFAULT_TAGS);
          }).catch(() => {
            onSuccess(getLocalCachedTags());
          });
        } else {
          saveLocalCachedTags([]);
          onSuccess([]);
        }
      },
      (err) => {
        console.error("Firestore tags subscription error:", err);
        if (onError) onError(err);
        onSuccess(getLocalCachedTags());
      }
    );
  } catch (err) {
    console.error("Firestore tags error:", err);
    if (onError) onError(err);
    onSuccess(getLocalCachedTags());
    return () => {};
  }
}

// Seed default tags into Firestore
export async function seedInitialTags() {
  try {
    for (const tag of DEFAULT_TAGS) {
      await setDoc(doc(db, TAGS_COLLECTION, tag.id), {
        name: tag.name,
        color: tag.color,
        createdAt: tag.createdAt,
      });
    }
  } catch (e) {
    console.warn("Seed default tags warning:", e);
  }
}

// Add a custom tag
export async function addCustomTag(name: string, color: string, description?: string): Promise<CustomTag> {
  const newTag: CustomTag = {
    id: `tag_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    name,
    color,
    description: description || "",
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, TAGS_COLLECTION, newTag.id), {
      name: newTag.name,
      color: newTag.color,
      description: newTag.description,
      createdAt: newTag.createdAt,
    });
  } catch (e) {
    console.error("Firestore addCustomTag error:", e);
  }

  const currentLocal = getLocalCachedTags();
  if (!currentLocal.some(t => t.name.toLowerCase() === name.toLowerCase())) {
    const updated = [...currentLocal, newTag];
    saveLocalCachedTags(updated);
  }

  return newTag;
}

// Delete a custom tag
export async function deleteCustomTag(tagId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, TAGS_COLLECTION, tagId));
  } catch (e) {
    console.warn("Firestore deleteCustomTag direct doc warning:", e);
  }

  try {
    // Fallback search cleanup if doc ID in Firestore was different from tag.id or name
    const snapshot = await getDocs(collection(db, TAGS_COLLECTION));
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (docSnap.id === tagId || data.id === tagId || data.name === tagId) {
        deleteDoc(doc(db, TAGS_COLLECTION, docSnap.id)).catch(() => {});
      }
    });
  } catch (e) {
    console.warn("Firestore deleteCustomTag query fallback warning:", e);
  }

  const currentLocal = getLocalCachedTags();
  const updated = currentLocal.filter((t) => t.id !== tagId && t.name !== tagId);
  saveLocalCachedTags(updated);
}
