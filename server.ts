import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload limit for base64 image uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Express JSON Error Handler (e.g. Entity Too Large)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && (err.type === "entity.too.large" || err.status === 413)) {
    return res.status(413).json({
      error: "圖片上傳檔案過大，請選用較小尺寸的圖片。",
    });
  }
  next(err);
});

// Initialize Gemini lazily or safely
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is missing.");
  }
  return new GoogleGenAI({ apiKey });
}

// API Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// AI Analysis Endpoint for LEAFLET modifications
app.post("/api/analyze-modification", async (req, res) => {
  try {
    const { text, imageBase64, mimeType, customTags = [] } = req.body;

    if (!text && !imageBase64) {
      return res.status(400).json({
        error: "請提供文字內容或圖片資料（Base64）以供分析。",
      });
    }

    const ai = getGeminiClient();

    const tagsHint = Array.isArray(customTags) && customTags.length > 0
      ? `現有自訂標籤可優先考慮使用：[${customTags.join(", ")}]。若適合亦可新增精準的新標籤。`
      : "請自動歸類合適的領域標籤（例如：韌體更新、PCB修改、機構調整、軟體修復、電源模組、感測器校正、馬達維修、檢驗記錄）。";

    const promptText = `
你是一位專業的 LEAFLET 工業設備與機種修改紀錄分析專家。
請分析使用者提供的文字內容與/或圖片照片紀錄，從中精準擷取並歸納以下資訊：
1. date: 記錄發生的日期，格式為 YYYY-MM-DD。若年份不明，請根據脈絡或今日日期(${new Date().toISOString().split('T')[0]})合理推斷。
2. model: 機種名稱或型號代號（必須包括機種，例如 "LF-3000", "LEAFLET Pro v2", "LF-200" 等）。若文字中未明確寫出，請根據規格、代碼或預設推斷最可能的機種名稱。
3. title: 簡短標題，重點說明此次修改重點（20字以內）。
4. description: 大致修改內容與詳細備註（包括問題現象、修改零件、電路/機構調整、版本更新、測試結果等）。
5. tags: 歸類標籤陣列。${tagsHint}

請嚴格以繁體中文 (zh-TW) 回覆 JSON 格式。
`;

    const contents: any[] = [];

    if (imageBase64) {
      // clean base64 prefix if present
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      contents.push({
        inlineData: {
          data: cleanBase64,
          mimeType: mimeType || "image/jpeg",
        },
      });
    }

    if (text) {
      contents.push({ text: `使用者輸入文字紀錄：\n${text}` });
    }

    contents.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            date: { type: Type.STRING, description: "YYYY-MM-DD format date" },
            model: { type: Type.STRING, description: "Machine model code/name" },
            title: { type: Type.STRING, description: "Short title summary" },
            description: { type: Type.STRING, description: "Detailed summary of modifications made" },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of category tags"
            },
            confidence: { type: Type.NUMBER, description: "Confidence score 0.0 to 1.0" }
          },
          required: ["date", "model", "title", "description", "tags"],
        },
      },
    });

    const responseText = response.text || "{}";
    const result = JSON.parse(responseText);

    return res.json({
      success: true,
      data: {
        date: result.date || new Date().toISOString().split("T")[0],
        model: result.model || "LEAFLET 通用機種",
        title: result.title || "修改紀錄",
        description: result.description || text || "無詳細內容",
        tags: Array.isArray(result.tags) && result.tags.length > 0 ? result.tags : ["一般修改"],
        confidence: result.confidence ?? 0.9,
      },
    });
  } catch (err: any) {
    console.error("Gemini analysis error:", err);
    return res.status(500).json({
      error: err?.message || "AI 分析過程發生錯誤，請稍後重試。",
    });
  }
});

// Fallback for unhandled /api routes to prevent returning index.html
app.all("/api/*", (req, res) => {
  res.status(404).json({
    error: `API 端點未找到: ${req.method} ${req.path}。請確認後端 Node.js 伺服器正在運行。`,
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
