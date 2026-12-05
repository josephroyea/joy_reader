export type Sentence = { text: string; page: number; start: number; end: number };
export type Bookmark = { page: number; label: string };
export type QA = { question: string; answer: string; page?: number };
export type Summary = { executive: string; takeaways: string[]; terms: { term: string; definition: string }[]; source: "AI" | "Offline" };
export type AppSettings = { volume: number; rate: number; voiceURI: string; theme: "light" | "dark"; lastSentence: number; lastPage: number };
