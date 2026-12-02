import { describe, expect, it } from 'vitest';
import { drawPromotionReward, drawShop, incomeForRound, operatorPrice, recruit, remainingCopies, upgradeCost } from '../domain/simulation.js';

const operators = { A: { tier: 'Ⅰ' }, B: { tier: 'Ⅱ' }, C: { tier: 'Ⅱ' } };

describe('规程终极同盟模拟', () => {
  it('按回合发放自然收入，并逐回合降低当前升级费用', () => {
    expect([1, 2, 9, 14].map(incomeForRound)).toEqual([4, 5, 12, 12]);
    expect(upgradeCost(1, 1)).toBe(4);
    expect(upgradeCost(2, 0)).toBe(8);
    expect(upgradeCost(3, 20)).toBe(0);
  });

  it('按自己与队友持有量扣减公共卡池，并且商店一次抽取不会超额', () => {
    const units = [{ id: 1, name: 'A', copies: 3 }];
    expect(remainingCopies(operators, units, { A: 20 }, 'A')).toBe(1);
    expect(drawShop(operators, units, { A: 20 }, 1, [1, 0], 3, () => 0)).toEqual(['A', null, null]);
  });

  it('购入第三名初始干员时晋升，仍占用三张卡池副本', () => {
    const units = [{ id: 1, name: 'A', copies: 1, x: 20 }, { id: 2, name: 'A', copies: 1 }];
    const result = recruit(units, 'A', 3);
    expect(result.promoted).toBe(true);
    expect(result.units).toEqual([{ id: 1, name: 'A', copies: 3, x: 20 }]);
    expect(remainingCopies(operators, result.units, {}, 'A')).toBe(21);
  });

  it('晋升时沿用已部署干员的站位', () => {
    const units = [{ id: 1, name: 'A', copies: 1 }, { id: 2, name: 'A', copies: 1, x: 40, y: 60, direction: 3 }];
    expect(recruit(units, 'A', 3).units).toEqual([{ id: 2, name: 'A', copies: 3, x: 40, y: 60, direction: 3 }]);
  });

  it('使用规程招募价格，晋升奖励为不重复的高一阶干员', () => {
    expect([operatorPrice(operators, 'A'), operatorPrice(operators, 'B')]).toEqual([2, 3]);
    expect(drawPromotionReward(operators, [], {}, 1, () => 0)).toEqual(['B', 'C', 'A']);
  });
});
