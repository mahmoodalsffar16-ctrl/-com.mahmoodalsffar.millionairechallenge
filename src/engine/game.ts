import { Question } from '../types/game';

export const PRIZE_LADDER = [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000];
export const SAFE_LEVELS = [4, 9]; // zero-based question indices: 5th and 10th question

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createClassicRun(bank: Question[]): Question[] {
  const sorted = [...bank].sort((a, b) => a.difficulty - b.difficulty);
  const picked: Question[] = [];
  for (let difficulty = 1; difficulty <= 5; difficulty++) {
    const bucket = shuffle(sorted.filter(q => q.difficulty === difficulty));
    picked.push(...bucket.slice(0, 3));
  }
  if (picked.length < 15) {
    const selectedIds = new Set(picked.map(q => q.id));
    const remaining = shuffle(sorted.filter(q => !selectedIds.has(q.id)));
    picked.push(...remaining.slice(0, 15 - picked.length));
  }
  return picked.slice(0, 15);
}

export function nextEndlessQuestion(bank: Question[], usedIds: string[], streak: number): Question | undefined {
  const available = bank.filter(q => !usedIds.includes(q.id));
  const pool = available.length ? available : bank;
  const targetDifficulty = Math.min(5, Math.floor(streak / 3) + 1);
  const near = pool.filter(q => q.difficulty === targetDifficulty);
  return shuffle(near.length ? near : pool)[0];
}


export function nextQuestionAtDifficulty(bank: Question[], usedIds: string[], difficulty: number): Question | undefined {
  const pool = bank.filter(q => q.difficulty === difficulty && !usedIds.includes(q.id));
  return shuffle(pool)[0];
}

export function getSafePrize(correctAnswers: number): number {
  if (correctAnswers >= 15) return PRIZE_LADDER[14];
  if (correctAnswers >= 10) return PRIZE_LADDER[9];
  if (correctAnswers >= 5) return PRIZE_LADDER[4];
  return 0;
}

/** Audience vote: a hint, never a guaranteed answer. */
export function createAudiencePoll(answerIndex: number): number[] {
  const correctShare = 38 + Math.floor(Math.random() * 31);
  const remaining = 100 - correctShare;
  const cuts = [0, 1].map(() => Math.floor(Math.random() * (remaining + 1))).sort((a, b) => a - b);
  const wrongShares = [cuts[0], cuts[1] - cuts[0], remaining - cuts[1]];
  wrongShares.sort(() => Math.random() - 0.5);
  const result = [0, 0, 0, 0];
  result[answerIndex] = correctShare;
  let cursor = 0;
  for (let i = 0; i < 4; i++) {
    if (i !== answerIndex) result[i] = wrongShares[cursor++];
  }
  return result;
}
