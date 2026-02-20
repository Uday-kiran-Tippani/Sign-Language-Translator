import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import { openai, ensureCompatibleFormat } from "./replit_integrations/audio/client";
import { toFile } from "openai";
import { Buffer } from "node:buffer";

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "am", "are", "was", "were", "be", "been", "being",
  "do", "does", "did", "will", "would", "could", "should", "shall", "may",
  "might", "must", "to", "of", "in", "for", "on", "with", "at", "by",
  "from", "as", "into", "through", "during", "before", "after", "above",
  "below", "between", "under", "again", "further", "then", "once",
  "very", "just", "also", "so", "than", "too", "quite", "rather",
]);

const PRONOUN_MAP: Record<string, string> = {
  "i": "I", "me": "I", "my": "MY", "mine": "MY", "myself": "I",
  "you": "YOU", "your": "YOUR", "yours": "YOUR", "yourself": "YOU",
  "he": "HE", "him": "HE", "his": "HIS", "himself": "HE",
  "she": "SHE", "her": "SHE", "hers": "HER", "herself": "SHE",
  "we": "WE", "us": "WE", "our": "OUR", "they": "THEY", "them": "THEY", "their": "THEIR",
};

const VERB_BASE_FORMS: Record<string, string> = {
  "going": "GO", "goes": "GO", "went": "GO", "gone": "GO",
  "coming": "COME", "comes": "COME", "came": "COME",
  "eating": "EAT", "eats": "EAT", "ate": "EAT", "eaten": "EAT",
  "drinking": "DRINK", "drinks": "DRINK", "drank": "DRINK",
  "sleeping": "SLEEP", "sleeps": "SLEEP", "slept": "SLEEP",
  "running": "RUN", "runs": "RUN", "ran": "RUN",
  "walking": "WALK", "walks": "WALK", "walked": "WALK",
  "talking": "TALK", "talks": "TALK", "talked": "TALK",
  "working": "WORK", "works": "WORK", "worked": "WORK",
  "playing": "PLAY", "plays": "PLAY", "played": "PLAY",
  "learning": "LEARN", "learns": "LEARN", "learned": "LEARN",
  "teaching": "TEACH", "teaches": "TEACH", "taught": "TEACH",
  "helping": "HELP", "helps": "HELP", "helped": "HELP",
  "wanting": "WANT", "wants": "WANT", "wanted": "WANT",
  "needing": "NEED", "needs": "NEED", "needed": "NEED",
  "liking": "LIKE", "likes": "LIKE", "liked": "LIKE",
  "loving": "LOVE", "loves": "LOVE", "loved": "LOVE",
  "knowing": "KNOW", "knows": "KNOW", "knew": "KNOW", "known": "KNOW",
  "thinking": "THINK", "thinks": "THINK", "thought": "THINK",
  "seeing": "SEE", "sees": "SEE", "saw": "SEE", "seen": "SEE",
  "saying": "SAY", "says": "SAY", "said": "SAY",
  "making": "MAKE", "makes": "MAKE", "made": "MAKE",
  "giving": "GIVE", "gives": "GIVE", "gave": "GIVE", "given": "GIVE",
  "taking": "TAKE", "takes": "TAKE", "took": "TAKE", "taken": "TAKE",
  "buying": "BUY", "buys": "BUY", "bought": "BUY",
  "sitting": "SIT", "sits": "SIT", "sat": "SIT",
  "standing": "STAND", "stands": "STAND", "stood": "STAND",
  "reading": "READ", "reads": "READ",
  "writing": "WRITE", "writes": "WRITE", "wrote": "WRITE", "written": "WRITE",
  "studying": "STUDY", "studies": "STUDY", "studied": "STUDY",
};

const NEGATION_WORDS = new Set(["not", "no", "never", "n't", "don't", "doesn't", "didn't", "won't", "wouldn't", "couldn't", "shouldn't", "can't", "isn't", "aren't", "wasn't", "weren't"]);
const QUESTION_WORDS = new Set(["what", "where", "when", "who", "why", "how", "which"]);

function transformToSignGrammar(text: string, language: "ASL" | "ISL"): string {
  const cleaned = text.replace(/[^\w\s'-]/g, "").trim();
  if (!cleaned) return "";
  const words = cleaned.toLowerCase().split(/\s+/);
  let isNegative = false;
  let isQuestion = false;
  let questionWord = "";
  const filtered: string[] = [];

  for (const word of words) {
    if (NEGATION_WORDS.has(word) || word.includes("n't")) { isNegative = true; continue; }
    if (QUESTION_WORDS.has(word)) { isQuestion = true; questionWord = word.toUpperCase(); continue; }
    if (STOP_WORDS.has(word)) continue;
    if (PRONOUN_MAP[word]) filtered.push(PRONOUN_MAP[word]);
    else if (VERB_BASE_FORMS[word]) filtered.push(VERB_BASE_FORMS[word]);
    else filtered.push(word.toUpperCase());
  }

  if (language === "ASL") {
    if (isQuestion && questionWord) filtered.push(questionWord);
    if (isNegative) filtered.push("NOT");
  } else {
    if (isNegative) {
      const verbIndex = filtered.findIndex(w => Object.values(VERB_BASE_FORMS).includes(w));
      if (verbIndex >= 0) filtered.splice(verbIndex + 1, 0, "NOT");
      else filtered.push("NOT");
    }
    if (isQuestion && questionWord) filtered.unshift(questionWord);
  }

  return filtered.join(" ");
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/transform-grammar", (req: Request, res: Response) => {
    const { text, language } = req.body;
    if (!text || !language) {
      return res.status(400).json({ error: "text and language are required" });
    }
    if (language !== "ASL" && language !== "ISL") {
      return res.status(400).json({ error: "language must be ASL or ISL" });
    }
    const result = transformToSignGrammar(text, language);
    const words = result.split(/\s+/).filter((w: string) => w.length > 0);
    res.json({ original: text, transformed: result, words, language });
  });

  app.post("/api/transcribe", async (req: Request, res: Response) => {
    try {
      const { audio } = req.body;
      if (!audio) {
        return res.status(400).json({ error: "audio (base64) is required" });
      }

      const audioBuffer = Buffer.from(audio, "base64");
      const { buffer: compatibleBuffer, format } = await ensureCompatibleFormat(audioBuffer);
      const file = await toFile(compatibleBuffer, `audio.${format}`);

      const response = await openai.audio.transcriptions.create({
        file,
        model: "gpt-4o-mini-transcribe",
        response_format: "json",
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Transcription error:", error);
      res.status(500).json({ error: "Failed to transcribe audio", details: error.message });
    }
  });

  app.post("/api/recognize-sign", async (req: Request, res: Response) => {
    try {
      const { image, language } = req.body;
      const lang = language || "ASL";

      if (!image) {
        return res.status(400).json({ error: "image (base64) is required" });
      }

      const imageData = image.startsWith("data:") ? image : `data:image/jpeg;base64,${image}`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-nano",
        max_completion_tokens: 200,
        messages: [
          {
            role: "system",
            content: `You are a sign language recognition expert. Analyze the image and identify any ${lang} (${lang === "ASL" ? "American Sign Language" : "Indian Sign Language"}) hand signs or gestures being performed. Respond ONLY with a JSON object in this exact format: {"signs": [{"word": "HELLO", "confidence": 85}]}. If no sign is detected or the image is unclear, respond with: {"signs": []}. Only include signs you can identify with reasonable confidence (above 60%). Use uppercase for sign words.`,
          },
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: imageData, detail: "low" },
              },
              {
                type: "text",
                text: `What ${lang} sign language gesture or hand sign is being shown in this image?`,
              },
            ],
          },
        ],
      });

      const content = response.choices[0]?.message?.content || '{"signs": []}';

      let parsed;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { signs: [] };
      } catch {
        parsed = { signs: [] };
      }

      const recognized = (parsed.signs || []).map((s: any) => ({
        word: String(s.word || "").toUpperCase(),
        confidence: Math.min(99, Math.max(50, Number(s.confidence) || 70)),
      }));

      res.json({
        language: lang,
        recognized,
        sentence: recognized.map((r: any) => r.word).join(" "),
        timestamp: Date.now(),
      });
    } catch (error: any) {
      console.error("Sign recognition error:", error);
      res.status(500).json({ error: "Failed to recognize sign", details: error.message });
    }
  });

  app.get("/api/sign-info/:word", (req: Request, res: Response) => {
    const word = req.params.word.toUpperCase();
    const signData: Record<string, { asl: string; isl: string }> = {
      "HELLO": { asl: "Open hand wave near forehead", isl: "Namaste gesture, palms together" },
      "THANK": { asl: "Flat hand from chin forward", isl: "Right hand touches forehead, moves down" },
      "YOU": { asl: "Point index finger forward", isl: "Point index finger forward" },
      "I": { asl: "Point to chest with index", isl: "Point to chest with index" },
      "HELP": { asl: "Fist on open palm, lift up", isl: "Both palms up, lift gesture" },
      "WANT": { asl: "Both hands claw, pull toward body", isl: "Hand reaches forward, pulls back" },
      "GO": { asl: "Both index fingers point and arc forward", isl: "Flat hand moves forward" },
      "LOVE": { asl: "Cross arms over chest", isl: "Both hands press to heart" },
      "GOOD": { asl: "Flat hand from chin forward down", isl: "Thumbs up" },
      "LEARN": { asl: "Take from book to forehead", isl: "Point to head, then book" },
    };

    const info = signData[word];
    if (!info) {
      return res.json({ word, found: false, message: "Sign information not available" });
    }
    res.json({ word, found: true, ...info });
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "healthy",
      version: "2.0.0",
      features: ["sign-recognition-ai", "speech-transcription", "grammar-transformation", "sign-info"],
      supportedLanguages: ["ASL", "ISL"],
    });
  });

  const httpServer = createServer(app);
  return httpServer;
}

