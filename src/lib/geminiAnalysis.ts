import { GoogleGenAI, Type } from "@google/genai";

export interface AnalysisResult {
  date: string;
  model: string;
  title: string;
  description: string;
  tags: string[];
  confidence?: number;
  isLocalFallback?: boolean;
}

export async function analyzeWithClientGemini(
  apiKey: string,
  text: string,
  imageBase64?: string,
  mimeType?: string,
  customTags: string[] = []
): Promise<AnalysisResult> {
  const ai = new GoogleGenAI({ apiKey });

  const tagsHint =
    customTags.length > 0
      ? `現有自訂標籤可優先考慮使用：[${customTags.join(", ")}]。若適合亦可新增精準的新標籤。`
      : "請自動歸類合適的領域標籤（例如：韌體更新、PCB修改、機構調整、軟體修復、電源模組、感測器校正、馬達維修、檢驗記錄）。";

  const promptText = `
你是一位專業的 LEAFLET 工業設備與機種修改紀錄分析專家。
請分析使用者提供的文字內容與/或圖片照片紀錄，從中精準擷取並歸納以下資訊：
1. date: 記錄發生的日期，格式為 YYYY-MM-DD。若年份不明，請根據脈絡或今日日期(${new Date().toISOString().split("T")[0]})合理推斷。
2. model: 機種名稱或型號代號（例如 "LF-3000", "LEAFLET Pro v2", "LF-200" 等）。若文字中未明確寫出，請根據規格、代碼或預設推斷最可能的機種名稱。
3. title: 簡短標題，重點說明此次修改重點（20字以內）。
4. description: 大致修改內容與詳細備註（包括問題現象、修改零件、電路/機構調整、版本更新、測試結果等）。
5. tags: 歸類標籤陣列。${tagsHint}

請嚴格以繁體中文 (zh-TW) 回覆 JSON 格式。
`;

  const contents: any[] = [];

  if (imageBase64) {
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

  let response;
  try {
    response = await ai.models.generateContent({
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
              description: "Array of category tags",
            },
            confidence: { type: Type.NUMBER, description: "Confidence score 0.0 to 1.0" },
          },
          required: ["date", "model", "title", "description", "tags"],
        },
      },
    });
  } catch (primaryErr: any) {
    console.warn("gemini-3.6-flash call failed, trying fallback model gemini-2.5-flash...", primaryErr);
    response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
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
              description: "Array of category tags",
            },
            confidence: { type: Type.NUMBER, description: "Confidence score 0.0 to 1.0" },
          },
          required: ["date", "model", "title", "description", "tags"],
        },
      },
    });
  }

  const responseText = response.text || "{}";
  const result = JSON.parse(responseText);

  return {
    date: result.date || new Date().toISOString().split("T")[0],
    model: result.model || "LEAFLET 通用機種",
    title: result.title || "設備修改紀錄",
    description: result.description || text || "設備修改與維修照片紀錄",
    tags: Array.isArray(result.tags) ? result.tags : ["設備維修"],
    confidence: typeof result.confidence === "number" ? result.confidence : 0.9,
  };
}
