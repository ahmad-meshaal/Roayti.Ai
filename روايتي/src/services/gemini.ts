import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const generatePlot = async (title: string, genre: string, summary: string) => {
  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `أنت مساعد كاتب محترف. ساعدني في تطوير حبكة لروايتي بعنوان "${title}" في تصنيف "${genre}". 
    الملخص الحالي: ${summary}
    
    يرجى تقديم:
    1. هيكل حبكة مفصل (بداية، وسط، نهاية).
    2. اقتراحات لثلاث شخصيات رئيسية.
    3. فكرة لخمسة فصول أولى.
    
    اجعل الإجابة باللغة العربية، بتنسيق Markdown جميل.`,
  });
  
  const response = await model;
  return response.text;
};

export const suggestCharacter = async (novelContext: string, characterRole: string) => {
  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `بناءً على سياق الرواية التالي: "${novelContext}"
    اقترح شخصية تلعب دور "${characterRole}".
    قدم الاسم، السمات، والدوافع.
    اجعل الإجابة باللغة العربية.`,
  });
  
  const response = await model;
  return response.text;
};

export const generateChapterContent = async (novelTitle: string, chapterTitle: string, context: string, previousChaptersSummary: string) => {
  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `أنت كاتب روايات مبدع. اكتب محتوى فصل لرواية بعنوان "${novelTitle}".
    عنوان الفصل: "${chapterTitle}"
    سياق الرواية: "${context}"
    ملخص الفصول السابقة: "${previousChaptersSummary}"
    
    اكتب الفصل بأسلوب أدبي رفيع، مشوق، وباللغة العربية. ركز على الحوارات والوصف والمشاعر.`,
  });
  
  const response = await model;
  return response.text;
};

export const generateCover = async (title: string, summary: string) => {
  // Step 1: Generate a descriptive prompt for the image
  const promptModel = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `أنت مصمم أغلفة كتب محترف. بناءً على عنوان الرواية "${title}" وملخصها "${summary}"، اكتب وصفاً دقيقاً ومفصلاً باللغة الإنجليزية ليتم استخدامه كمطالبة (Prompt) لتوليد صورة غلاف فني للرواية. 
    يجب أن يكون الوصف فنياً، يركز على الألوان، الإضاءة، والرموز المعبرة عن القصة. 
    اجعل الوصف باللغة الإنجليزية فقط وبدون أي مقدمات.`,
  });
  
  const promptResponse = await promptModel;
  const imagePrompt = promptResponse.text;

  // Step 2: Generate the image
  const imageModel = ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        {
          text: `A professional book cover art. The title "${title}" must be written clearly in Arabic calligraphy at the top or center. High resolution, professional design, cinematic lighting, ${imagePrompt}`,
        },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: "3:4",
      },
    },
  });

  const imageResponse = await imageModel;
  
  for (const part of imageResponse.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  
  return null;
};
