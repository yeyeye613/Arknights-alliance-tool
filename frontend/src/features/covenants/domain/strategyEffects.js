export const STRATEGY_EFFECTS = [
  {
    id: "wang",
    label: "望 · 黑白相易",
    covenant: "炎",
    description: "战斗开始时收集【炎】干员部分属性召唤“炎佑”",
    extra: {
      type: "在场效果",
      condition: "在场9名不同【炎】干员",
      description: "召唤两只“炎佑”",
    },
  },
  {
    id: "naren",
    label: "娜仁图亚 · 沙洲梦魇",
    covenant: "萨尔贡",
    description: "【萨尔贡】干员开启技能会使所有【萨尔贡】干员攻击力增加",
  },
  {
    id: "luoluo",
    label: "洛洛 · 自发制造",
    covenant: "维多利亚",
    description:
      "【维多利亚】干员技能开启后，周围八格干员同时享受该干员携带的装备效果，持续一定时间",
  },
  {
    id: "gladiia",
    label: "歌蕾蒂娅 · 猎人战法",
    covenant: "阿戈尔",
    description:
      "前3名【阿戈尔】干员首次被击倒时召唤整备区最右侧一名可部署至当前位置的【阿戈尔】干员",
  },
  {
    id: "flametail",
    label: "焰尾 · 骑士团长",
    covenant: "卡西米尔",
    description:
      "【卡西米尔】干员阻挡时每2秒对周围敌人造成真实伤害并晕眩，未阻挡时攻击附带真实伤害",
  },
  {
    id: "kjera",
    label: "耶拉 · 不融信念",
    covenant: "谢拉格",
    description:
      "战斗开始时召唤可自主行动的“不眠雪山”，其攻击力和生命值随谢拉格层数提升而提升",
  },
  {
    id: "tribunal",
    label: "裁度 · 量体裁衣",
    covenant: "叙拉古",
    description:
      "每次攻击时有65%概率为敌人随机附加一个异常状态，持续(1.5+0.003×层数)秒；敌人存在2种或以上异常状态时，每秒对自身及周围一定范围内的敌人造成(1400+12×层数)点真实伤害",
  },
];

export function resolveCovenantEffects(covenant, strategyId) {
  const strategy = STRATEGY_EFFECTS.find(
    (item) => item.id === strategyId && item.covenant === covenant.name,
  );
  if (!strategy) return covenant.effects;

  const effects = covenant.effects.map((effect) =>
    effect.type === "在场效果" && effect.condition?.includes("6名")
      ? { ...effect, description: strategy.description }
      : effect,
  );
  if (strategy.extra) effects.push(strategy.extra);
  return effects;
}
