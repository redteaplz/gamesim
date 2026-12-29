import { describe, expect, it } from 'vitest';
import { ensureQuestionBanksLoaded, QUESTION_BANK_META } from './questionBanks';

describe('bankMeta', () => {
  it('matches exact total and per-difficulty counts of all 10 built-in banks', async () => {
    const banks = await ensureQuestionBanksLoaded();
    expect(banks).toHaveLength(QUESTION_BANK_META.length);
    for (const meta of QUESTION_BANK_META) {
      const bank = banks.find((b) => b.id === meta.id)!;
      expect(bank).toBeDefined();
      expect(bank.questions).toHaveLength(meta.totalCount);
      const counts = { 1: 0, 2: 0, 3: 0 };
      for (const q of bank.questions) {
        counts[q.difficulty ?? 2] += 1;
      }
      expect(counts).toEqual(meta.counts);
    }
  });
});
