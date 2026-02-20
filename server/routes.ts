import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";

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

const SIGN_VOCABULARY = [
  "HELLO", "THANK", "YOU", "I", "PLEASE", "SORRY", "YES", "NO",
  "HELP", "WANT", "NEED", "GO", "COME", "EAT", "DRINK", "WATER",
  "FOOD", "HOME", "SCHOOL", "WORK", "FRIEND", "FAMILY", "LOVE",
  "GOOD", "BAD", "HAPPY", "SAD", "LEARN", "TEACH", "UNDERSTAND",
  "NAME", "WHAT", "WHERE", "WHEN", "WHY", "HOW", "NOT", "MY", "YOUR",
  "MORE", "STOP", "WAIT", "SIT", "STAND", "WALK", "RUN", "SLEEP",
  "THINK", "SEE", "TALK", "LISTEN", "READ", "WRITE", "LIKE",
];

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

  app.post("/api/recognize-sign", (req: Request, res: Response) => {
    const { language } = req.body;
    const lang = language || "ASL";
    const count = 1 + Math.floor(Math.random() * 3);
    const recognized: Array<{ word: string; confidence: number }> = [];

    for (let i = 0; i < count; i++) {
      const word = SIGN_VOCABULARY[Math.floor(Math.random() * SIGN_VOCABULARY.length)];
      const confidence = 70 + Math.floor(Math.random() * 28);
      recognized.push({ word, confidence });
    }

    res.json({
      language: lang,
      recognized,
      sentence: recognized.map(r => r.word).join(" "),
      timestamp: Date.now(),
    });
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
      version: "1.0.0",
      features: ["sign-recognition", "grammar-transformation", "sign-info"],
      supportedLanguages: ["ASL", "ISL"],
    });
  });

  const httpServer = createServer(app);
  return httpServer;
}
