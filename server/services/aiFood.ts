import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY;

export async function analyzeFood(base64Image: string) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const result = await model.generateContent([
    {
      inlineData: {
        mimeType: "image/jpeg",
        data: base64Image,
      },
    },
    {
      text: `Analyze this food photo. Return ONLY valid JSON with no other text, no markdown backticks:
{
  "name": "food name",
  "calories": estimated_number,
  "protein": grams_number,
  "carbs": grams_number,
  "fat": grams_number,
  "rating": "good" or "moderate" or "limit",
  "gi_note": "one sentence about glycemic impact for someone with PCOS"
}

Rating criteria for PCOS:
- "good": Low GI, anti-inflammatory, high fiber, lean protein, healthy fats
- "moderate": Medium GI, fine in moderation
- "limit": High GI, high dairy, highly processed, high sugar, inflammatory`,
    },
  ]);

  const text = result.response.text();
  const clean = text.replace(/```json\n?|```\n?/g, "").trim();
  return JSON.parse(clean);
}
