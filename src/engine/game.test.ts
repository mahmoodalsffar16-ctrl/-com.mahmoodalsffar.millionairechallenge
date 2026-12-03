import { createClassicRun, createAudiencePoll, getSafePrize, nextEndlessQuestion, nextQuestionAtDifficulty, PRIZE_LADDER } from './game';
import { QUESTIONS } from '../data/questions';

test('classic prize ladder has 15 increasing steps and a one-million top prize', () => {
  expect(PRIZE_LADDER).toHaveLength(15);
  expect(PRIZE_LADDER[14]).toBe(1000000);
  expect(PRIZE_LADDER.every((value, i, all) => i === 0 || value > all[i - 1])).toBe(true);
});

test('safe prize is zero before first milestone and increases at milestones', () => {
  expect(getSafePrize(3)).toBe(0);
  expect(getSafePrize(5)).toBe(1000);
  expect(getSafePrize(10)).toBe(32000);
  expect(getSafePrize(15)).toBe(1000000);
});

test('endless mode returns a valid unused question where possible', () => {
  const question = nextEndlessQuestion(QUESTIONS, [], 0);
  expect(question).toBeDefined();
  expect(QUESTIONS.some(item => item.id === question?.id)).toBe(true);
});

test('classic run selects 15 questions from the bilingual bank', () => {
  const run = createClassicRun(QUESTIONS);
  expect(run).toHaveLength(15);
  expect(new Set(run.map(q => q.id)).size).toBe(15);
});

test('question bank entries have four bilingual options and valid answers', () => {
  expect(QUESTIONS.length).toBeGreaterThanOrEqual(50);
  for (const question of QUESTIONS) {
    expect(question.options).toHaveLength(4);
    expect(question.answerIndex).toBeGreaterThanOrEqual(0);
    expect(question.answerIndex).toBeLessThan(4);
    expect(question.prompt.ar.length).toBeGreaterThan(0);
    expect(question.prompt.en.length).toBeGreaterThan(0);
  }
});

test('question swap keeps the selected difficulty', () => {
  const question = nextQuestionAtDifficulty(QUESTIONS, ['q01','q02','q03'], 1);
  expect(question?.difficulty).toBe(1);
});

test('audience poll always totals 100 and returns four non-negative votes', () => {
  for (let i = 0; i < 50; i++) {
    const poll = createAudiencePoll(2);
    expect(poll).toHaveLength(4);
    expect(poll.reduce((sum, value) => sum + value, 0)).toBe(100);
    expect(poll.every(value => value >= 0)).toBe(true);
  }
});

test('question IDs are unique and every entry has complete bilingual content', () => {
  const ids = QUESTIONS.map(question => question.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const question of QUESTIONS) {
    expect(question.difficulty).toBeGreaterThanOrEqual(1);
    expect(question.difficulty).toBeLessThanOrEqual(5);
    expect(question.category.ar.trim().length).toBeGreaterThan(0);
    expect(question.category.en.trim().length).toBeGreaterThan(0);
    expect(question.explanation.ar.trim().length).toBeGreaterThan(0);
    expect(question.explanation.en.trim().length).toBeGreaterThan(0);
    for (const option of question.options) {
      expect(option.ar.trim().length).toBeGreaterThan(0);
      expect(option.en.trim().length).toBeGreaterThan(0);
    }
  }
});

test('classic run has three questions at each difficulty when the bank allows it', () => {
  const run = createClassicRun(QUESTIONS);
  const counts = [1, 2, 3, 4, 5].map(level => run.filter(question => question.difficulty === level).length);
  expect(counts).toEqual([3, 3, 3, 3, 3]);
});

test('audience poll respects every valid answer index', () => {
  for (let answerIndex = 0; answerIndex < 4; answerIndex++) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const poll = createAudiencePoll(answerIndex);
      expect(poll[answerIndex]).toBeGreaterThanOrEqual(38);
      expect(poll[answerIndex]).toBeLessThanOrEqual(68);
      expect(poll.reduce((sum, value) => sum + value, 0)).toBe(100);
    }
  }
});

test('question swap never repeats an already used question', () => {
  const used = QUESTIONS.filter(question => question.difficulty === 1).map(question => question.id);
  const replacement = nextQuestionAtDifficulty(QUESTIONS, used, 1);
  expect(replacement).toBeUndefined();
});
