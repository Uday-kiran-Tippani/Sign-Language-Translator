import { createContext, useContext, useState, useMemo, useCallback, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SignLanguageType } from "@/lib/grammar";

interface ConversationEntry {
  id: string;
  type: "sign-to-text" | "voice-to-sign";
  input: string;
  output: string;
  signGrammar?: string;
  timestamp: number;
  language: SignLanguageType;
}

interface AppContextValue {
  language: SignLanguageType;
  setLanguage: (lang: SignLanguageType) => void;
  conversationHistory: ConversationEntry[];
  addConversationEntry: (entry: Omit<ConversationEntry, "id" | "timestamp">) => void;
  clearHistory: () => void;
  isSpeaking: boolean;
  setIsSpeaking: (val: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const HISTORY_KEY = "signbridge_history";
const LANGUAGE_KEY = "signbridge_language";

export function AppProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SignLanguageType>("ASL");
  const [conversationHistory, setConversationHistory] = useState<ConversationEntry[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!loaded) {
    AsyncStorage.getItem(LANGUAGE_KEY).then((val) => {
      if (val === "ASL" || val === "ISL") setLanguageState(val);
    });
    AsyncStorage.getItem(HISTORY_KEY).then((val) => {
      if (val) {
        try { setConversationHistory(JSON.parse(val)); } catch {}
      }
    });
    setLoaded(true);
  }

  const setLanguage = useCallback((lang: SignLanguageType) => {
    setLanguageState(lang);
    AsyncStorage.setItem(LANGUAGE_KEY, lang);
  }, []);

  const addConversationEntry = useCallback((entry: Omit<ConversationEntry, "id" | "timestamp">) => {
    const newEntry: ConversationEntry = {
      ...entry,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
    };
    setConversationHistory((prev) => {
      const updated = [newEntry, ...prev].slice(0, 100);
      AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setConversationHistory([]);
    AsyncStorage.removeItem(HISTORY_KEY);
  }, []);

  const value = useMemo(() => ({
    language,
    setLanguage,
    conversationHistory,
    addConversationEntry,
    clearHistory,
    isSpeaking,
    setIsSpeaking,
  }), [language, setLanguage, conversationHistory, addConversationEntry, clearHistory, isSpeaking, setIsSpeaking]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
