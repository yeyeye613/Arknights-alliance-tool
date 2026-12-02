// 12.02 规程热更新差量；初版数据保持原样以便旧存档和分享码继续解析。
import baseCovenants from "@/data/covenants.guicheng.json";
import baseOperators from "@/data/operators.guicheng.json";
import baseEquipment from "@/data/equipment.guicheng.json";

const COVENANT_EFFECT_CHANGES = {
  炎: { 1: "战斗开始时，【炎】干员每次攻击时造成攻击力20%的随机元素损伤；全场敌人元素损伤恢复速度增加(80+1.5×层数)%" },
  萨尔贡: {
    0: "【萨尔贡】干员开启技能时，所有【萨尔贡】干员攻击速度提升（有上限），持续一定时间（受层数影响）",
    1: "【萨尔贡】干员每次开启技能时，在攻击范围内制造一个流沙地面。位于流沙地面上的敌人受到一定的迟钝效果（受层数影响），每5秒造成一次法术伤害（受层数影响）并束缚1秒；【萨尔贡】干员技能持续期间，攻击范围内的流沙地面使敌人的迟钝效果变为2倍，每秒受到(1200+8×层数)点法术伤害",
  },
  谢拉格: { 2: "战场上每25秒闪过一阵寒风使敌人寒冷一定时间（受层数影响）" },
  叙拉古: {
    0: "【叙拉古】干员部署后攻击速度提升，持续一定时间（受层数影响）",
    1: "在场6名不同【叙拉古】干员时，【叙拉古】干员每次攻击有30%概率为敌人随机附加一个异常状态，持续一定时间（受层数影响）；敌人存在2种或以上异常状态时，每秒对自身及周围的敌人造成(1200+8×层数)点真实伤害",
  },
  卡西米尔: { 1: "【卡西米尔】地面干员被击倒时离场，并召唤整备区最右侧的【卡西米尔】干员上场（不改变当前盟约的激活状态）；【卡西米尔】干员开启技能或部署后30秒内攻击时附带攻击力55%的真实伤害" },
};

export const covenantsGuichengHotfix = Object.fromEntries(
  Object.entries(baseCovenants).map(([name, covenant]) => [
    name,
    COVENANT_EFFECT_CHANGES[name]
      ? {
          ...covenant,
          effects: covenant.effects.map((effect, index) => ({
            ...effect,
            description: COVENANT_EFFECT_CHANGES[name][index] ?? effect.description,
          })),
        }
      : covenant,
  ]),
);

const OPERATOR_CHANGES = {
  艾丝黛尔: { traits: [{ description: "每次开启技能时使已激活的【萨尔贡】层数+3（每回合至多叠加3层）", upgraded: "每次开启技能时使已激活的【萨尔贡】层数+6（每回合至多叠加6层）" }] },
  拜松: { covenants: ["炎", "坚守"], traits: [{ description: "【炎】【坚守】层数+2", upgraded: "【炎】【坚守】层数+4" }] },
  幽灵鲨: { covenants: ["阿戈尔", "不屈"] },
  褐果: { traits: [{ trigger: "售出时", description: "下回合额外获得1资金", upgraded: "下回合额外获得2资金" }] },
  慕斯: { traits: [{ description: "使已激活的【维多利亚】层数+3", upgraded: "使已激活的【维多利亚】层数+6" }] },
  陨星: { covenants: ["迅捷", "灵巧"], traits: [{ description: "每次开启技能时使已激活的【迅捷】【灵巧】层数+1（每回合至多叠加2层）", upgraded: "每次开启技能时使已激活的【迅捷】【灵巧】层数+2（每回合至多叠加4层）" }] },
  角峰: { traits: [{ type: "单次叠加", trigger: "获得时", description: "【谢拉格】层数+1（每次触发后升级，至多叠加10层）", upgraded: undefined }] },
  拉普兰德: { covenants: ["叙拉古", "独行"], traits: [{ description: "【叙拉古】层数+3", upgraded: "【叙拉古】层数+6" }] },
  深靛: { traits: [{ description: "使已激活的【伊比利亚】层数+3", upgraded: "使已激活的【伊比利亚】层数+6" }] },
  卡达: { covenants: ["奥术", "灵巧"], traits: [{ description: "使已激活的【奥术】【灵巧】层数+1", upgraded: "使已激活的【奥术】【灵巧】层数+2" }] },
  杰克: { traits: [{ description: "攻击力和生命上限+25%，造成的伤害变为弱点伤害（根据敌人的防御力与法术抗性变换伤害类型）", upgraded: "攻击力和生命上限+50%，造成的伤害变为弱点伤害（根据敌人的防御力与法术抗性变换伤害类型）" }] },
  地灵: { traits: [{ description: "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】层数+2（每回合至多叠加4层）", upgraded: "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】层数+4（每回合至多叠加8层）" }] },
  镜匠: { tier: "Ⅰ", covenants: ["协防干员"], traits: [{ type: "持续叠加", trigger: "休整期结束时", description: "使已激活的附加盟约层数+1", upgraded: "使已激活的附加盟约层数+1（此干员在整备区也生效）" }] },
  折光: { covenants: ["莱塔尼亚", "精准"], traits: [{ description: "使已激活的【莱塔尼亚】【精准】层数+3", upgraded: "使已激活的【莱塔尼亚】【精准】层数+6" }] },
  泡泡: { traits: [{ description: "每次开启技能时使已激活的【萨尔贡】【坚守】层数+5（每回合至多叠加10层）", upgraded: "每次开启技能时使已激活的【萨尔贡】【坚守】层数+10（每回合至多叠加10层）" }] },
  复奏: { traits: [{ description: "若为本回合首次主动刷新，使已激活的【莱塔尼亚】【叙拉古】层数+3（此干员在整备区也生效）", upgraded: "若为本回合首次主动刷新，使已激活的【叙拉古】【莱塔尼亚】层数+6（此干员在整备区也生效）" }] },
  奥斯塔: { traits: [{ description: "获得1次免费刷新（触发2次后升级，至多获得3次免费刷新）", upgraded: undefined }] },
  哈洛德: { traits: [{ type: "持续叠加", trigger: "获得时", description: "自身所属盟约层数+4（无需激活盟约）", upgraded: "自身所属盟约层数+8（无需激活盟约）" }, { type: "作战能力", trigger: "战斗中", description: "【维多利亚】【谢拉格】每叠加5层，本干员攻击力+1%", upgraded: "【维多利亚】【谢拉格】每叠加5层，本干员攻击力+2%" }] },
  承曦格雷伊: { traits: [{ description: "获得一件灵巧涡轮手套、精准狙击镜或随身身份牌", upgraded: "获得一件灵巧涡轮手套、精准狙击镜或随身身份牌，重复一次" }] },
  宴: { traits: [{ type: "整备能力", trigger: "休整期结束时", description: "自身售出价格+1（自身售出价格至多为3）", upgraded: "自身售出价格+2（自身售出价格至多为6）" }] },
  真理: { covenants: ["乌萨斯", "奥术"] },
  铸铁: { traits: [{ type: "整备能力", trigger: undefined, description: "售出价格为2", upgraded: "售出价格为4" }] },
  星源: { covenants: ["助力", "奇迹"], traits: [{ description: "使当前已激活且层数最多的盟约层数+2（此干员在整备区也生效）", upgraded: "使当前已激活且层数最多的盟约层数+4（此干员在整备区也生效）" }] },
  截云: { tier: "Ⅱ", covenants: ["炎", "精准"], traits: [{ type: "单次叠加", trigger: "获得时", description: "获得等同于当前调度中心等级的【炎】层数", upgraded: "获得等同于当前调度中心等级两倍的【炎】层数" }] },
  海沫: { covenants: ["伊比利亚", "灵巧"] },
  极光: { traits: [{ type: "作战能力", trigger: "战斗中", description: "对每名敌人首次造成伤害时使目标陷入4秒寒冷", upgraded: "对每名敌人首次造成伤害时使目标陷入8秒寒冷" }] },
  初雪: { covenants: ["谢拉格", "协防干员", "迅捷"] },
  忍冬: { traits: [{ type: "单次叠加", trigger: "获得时", description: "自身所属盟约层数+6（无需激活盟约）", upgraded: "自身所属盟约层数+12（无需激活盟约）" }] },
  诗怀雅: { tier: "Ⅲ", covenants: ["炎"], traits: [{ type: "整备能力", trigger: "获得时", description: "获得一枚“盟约之币”", upgraded: "获得两枚“盟约之币”" }] },
  黑键: { covenants: ["莱塔尼亚"], traits: [{ description: "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】层数+1（每回合至多叠加14层）", upgraded: "攻击范围内每有一名敌人被击倒使已激活的【莱塔尼亚】层数+2（每回合至多叠加28层）" }] },
  维伊: { covenants: ["乌萨斯"] },
  余: { covenants: ["炎"] },
  森蚺: { traits: [{ description: "部署时使已激活的【萨尔贡】【不屈】盟约层数+6（每回合至多叠加12层）", upgraded: "部署时使已激活的【萨尔贡】【不屈】盟约层数+12（每回合至多叠加24层）" }] },
  灵知: { covenants: ["谢拉格"] },
  归溟幽灵鲨: { covenants: ["阿戈尔"] },
  W: { traits: [{ type: "持续叠加", trigger: "休整期结束时", description: "使已激活的【迅捷】层数+12", upgraded: "使已激活的【迅捷】层数+24" }] },
  霍尔海雅: { traits: [{ description: "每次开启技能时使自身已激活的盟约层数+4（每场战斗至多叠加8层）", upgraded: "每次开启技能时使自身已激活的盟约层数+8（每场战斗至多叠加16层）" }] },
  艾丽妮: { covenants: ["伊比利亚", "独行"], traits: [{ type: "作战能力", trigger: "战斗中", description: "【伊比利亚】每叠加2层，本干员攻击力+1%", upgraded: "【伊比利亚】每叠加1层，本干员攻击力+1%" }] },
  棘刺: { traits: [{ description: "使已激活的【伊比利亚】【奥术】叠加等同于场上所有干员售出价格的层数（每回合至多叠加16层）", upgraded: "使已激活的【伊比利亚】【奥术】叠加等同于场上所有干员售出价格2倍的层数（每回合至多叠加32层）" }] },
  凛御银灰: { traits: [{ description: "自身及身前一格【谢拉格】【灵巧】干员每场战斗的叠层上限+75%", upgraded: "自身及身前一格【谢拉格】【灵巧】干员每场战斗的叠层上限+150%" }] },
  铃兰: { covenants: ["叙拉古", "聚合"] },
  贝洛内: { traits: [{ type: "作战能力", trigger: "战斗中", description: "【叙拉古】【突袭】每叠加2层，本干员攻击力+1%", upgraded: "【叙拉古】【突袭】每叠加2层，本干员攻击力+2%" }] },
  隐德来希: { traits: [{ type: "持续叠加", trigger: "休整期结束时", description: "使自身已激活的盟约层数+12（每回合至多叠加24层）", upgraded: "使自身已激活的盟约层数+24（每回合至多叠加24层）" }] },
  溯光星源: { covenants: ["奥术", "迅捷"] },
  老鲤: { traits: [{ type: "整备能力", trigger: "休整期结束时", description: "使下个休整期额外获得1资金（此干员在整备区也生效）", upgraded: "使下个休整期额外获得2资金（此干员在整备区也生效）" }] },
  焰尾: { traits: [{ description: "整备区每有一名干员，使已激活的【卡西米尔】层数+2、【迅捷】层数+1", upgraded: "整备区每有一名干员，使已激活的【卡西米尔】层数+4、【迅捷】层数+2" }] },
  冻河: { traits: [{ description: "攻击范围内每有一名敌人被击倒使已激活的【乌萨斯】【迅捷】层数+1（每场战斗至多叠加16层、8层）", upgraded: "攻击范围内每有一名敌人被击倒使已激活的【乌萨斯】【迅捷】层数+2（每场战斗至多叠加32层、16层）" }] },
  引星棘刺: { traits: [{ description: "使已激活的【伊比利亚】【迅捷】层数+16", upgraded: "使已激活的【伊比利亚】【迅捷】层数+32" }] },
  荒芜拉普兰德: { covenants: ["叙拉古", "奥术"], traits: [{ description: "每击倒一名敌人使已激活的【叙拉古】层数+2（每场战斗至多叠加20层）（晋升为精锐状态时，使所有【叙拉古】干员获得此效果）", upgraded: "所有【叙拉古】干员每击倒一名敌人使已激活的【叙拉古】层数+4（每场战斗至多叠加40层）" }] },
  史尔特尔: { traits: [{ description: "部署时使已激活的【突袭】【不屈】层数+4（每回合至多叠加16层）", upgraded: "部署时使已激活的【突袭】【不屈】层数+8（每回合至多叠加32层）" }] },
  锏: { traits: [{ type: "单次叠加", trigger: "获得时", description: "自身所属盟约层数+8（无需激活盟约）", upgraded: "自身所属盟约层数+16（无需激活盟约）" }, { type: "持续叠加", trigger: "战斗中", description: "部署时使自身已激活的盟约层数+8（每场战斗至多叠加24层）", upgraded: "部署时使自身已激活的盟约层数+16（每场战斗至多叠加48层）" }] },
  蕾缪安: { covenants: ["精准", "迅捷"], traits: [{ type: "作战能力", trigger: "战斗中", description: "【精准】【迅捷】每叠加5层，本干员攻击力+1%", upgraded: "【精准】【迅捷】每叠加5层，本干员攻击力+2%" }] },
};

const operatorEntries = Object.entries(baseOperators);
const TIERS = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];
for (const [name, changes] of Object.entries(OPERATOR_CHANGES)) {
  const previous = baseOperators[name];
  const updated = {
    ...previous,
    ...changes,
    traits: changes.traits
      ? changes.traits.map((trait, index) => ({ ...previous?.traits[index], ...trait }))
      : previous.traits,
  };
  const index = previous
    ? operatorEntries.findIndex(([existingName]) => existingName === name)
    : operatorEntries.findIndex(([, operator]) => TIERS.indexOf(operator.tier) > TIERS.indexOf(updated.tier));
  if (previous) operatorEntries[index][1] = updated;
  else operatorEntries.splice(index, 0, [name, updated]);
}
export const operatorsGuichengHotfix = Object.fromEntries(
  operatorEntries.filter(([name]) => name !== "矩" && name !== "乌有"),
);

export const equipmentGuichengHotfix = {
  ...baseEquipment,
  定期存折: {
    ...baseEquipment["定期存折"],
    base: "装备时销毁，获得1资金（持有时每回合+1）",
    advanced: "装备时销毁，获得1资金（持有时每回合+1）",
  },
};
