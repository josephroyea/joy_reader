import { create } from "zustand";
import type { AppSettings, Bookmark, QA, Sentence, Summary } from "@/types";

type State = {
  fileName: string; pageCount: number; sentences: Sentence[]; currentSentence: number;
  page: number; settings: AppSettings; bookmarks: Bookmark[]; notes: Record<number,string>;
  summary: Summary | null; qa: QA[]; set: (v: Partial<State>) => void;
  updateSettings: (v: Partial<AppSettings>) => void;
};
const defaults: AppSettings = { volume: .8, rate: 1, voiceURI: "", theme: "light", lastSentence: 0, lastPage: 1 };
export const useAppStore = create<State>((set) => ({
  fileName: "", pageCount: 0, sentences: [], currentSentence: 0, page: 1,
  settings: defaults, bookmarks: [], notes: {}, summary: null, qa: [],
  set: (v) => set(v),
  updateSettings: (v) => set((s) => ({ settings: { ...s.settings, ...v } }))
}));
