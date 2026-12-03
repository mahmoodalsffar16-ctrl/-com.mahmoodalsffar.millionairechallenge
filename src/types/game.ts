export type Language = 'ar' | 'en';
export type GameMode = 'classic' | 'endless';
export type Bilingual = { ar: string; en: string };
export type Question = {
  id: string;
  category: Bilingual;
  difficulty: number;
  prompt: Bilingual;
  options: [Bilingual, Bilingual, Bilingual, Bilingual];
  answerIndex: number;
  explanation: Bilingual;
};
