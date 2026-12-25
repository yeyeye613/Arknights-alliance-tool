import {
  computeCovenantStats,
  countBaseCovenants,
  getSortedCovenants,
} from "@/features/covenants/domain/covenantStats";
import { getEffectiveOperatorCovenants } from "@/entities/operator";

const ECONOMIC_COVENANTS = ["远见", "奇迹", "投资人"];

export function simulationCovenantStats(units, version) {
  const deployed = units.filter((unit) => unit.x !== undefined);
  const counts = computeCovenantStats(deployed, version).counts;
  const all = countBaseCovenants(units, version);
  for (const name of ECONOMIC_COVENANTS) counts[name] = all[name] || 0;
  const present = Object.fromEntries(Object.entries(counts).filter(([name, count]) => count && version.covenants[name]));
  const ordered = getSortedCovenants(present, version.covenants);
  const active = Object.fromEntries(
    Object.entries(version.covenants).map(([name, covenant]) => [
      name,
      (counts[name] || 0) >= covenant.activateCount,
    ]),
  );
  return { active, counts: present, ordered: [...ordered, ...Object.keys(version.covenants).filter(name => !present[name])] };
}

function traitDescription(unit, trait) {
  return unit.copies === 3 && trait.upgraded
    ? trait.upgraded
    : trait.description;
}

export function triggeredTraits(unit, operators) {
  return (operators[unit.name].traits || []).flatMap((trait) => {
    const text = traitDescription(unit, trait);
    const parts = text.replace(/^<[^>]+>/, "").split(/<([^>]+)>/);
    const effects = [{ ...trait, description: parts[0], upgraded: undefined }];
    for (let index = 1; index < parts.length; index += 2) {
      effects.push({
        ...trait,
        trigger: parts[index],
        grantsFront: parts[0].includes('使身前一格干员获得特质'),
        description: parts[index + 1],
        upgraded: undefined,
      });
    }
    return effects;
  });
}

export function battleTriggerLimit(trait) {
  const amount = /层数\+(\d+)/.exec(trait.description);
  const cap = /每(?:回合|场战斗)至多叠加(\d+)层/.exec(trait.description);
  if (trait.trigger === "战斗开始时") return 1;
  return amount && cap ? Math.ceil(Number(cap[1]) / Number(amount[1])) : 0;
}

export function adjacentUnit(unit, units, distance = 1) {
  const [dx, dy] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ][unit.direction ?? 1];
  return units.find(
    (other) =>
      other.x === unit.x + dx * distance && other.y === unit.y + dy * distance,
  );
}

// 返回一次特质结算的层数增量；不在此处修改响应式状态。
export function traitLayerChanges(unit, trait, context) {
  const { units, version, active, layers, refreshes, obtained, spent, level } =
    context;
  const text = traitDescription(unit, trait);
  const elite = unit.copies === 3 ? 2 : 1;
  const changes = {};
  const add = (names, amount, requiresActive = true) => {
    for (const name of new Set(names)) {
      if (!requiresActive || active[name])
        changes[name] = (changes[name] || 0) + amount;
    }
  };
  const memberships = (target) =>
    getEffectiveOperatorCovenants(target, version);
  const deployed = units.filter((item) => item.x !== undefined);
  if (text.includes("层数最多")) {
    const names = Object.keys(active).filter((name) => active[name]);
    const max = Math.max(...names.map((name) => layers[name] || 0));
    // 并列时按当前版本盟约顺序选择，避免同一次效果给多个盟约叠层。
    const name = names.find((name) => (layers[name] || 0) === max);
    if (name) add([name], Number(/层数\+(\d+)/.exec(text)[1]));
  } else if (text.includes("场上所有干员售出价格")) {
    const total = deployed.reduce(
      (sum, current) => sum + (current.sellPrice || 1),
      0,
    );
    add(
      [...text.matchAll(/【([^】]+)】/g)].map((m) => m[1]),
      Math.min(total * elite, Number(/至多叠加(\d+)层/.exec(text)[1])),
    );
  } else if (/使(?:自身.*)?身[前后]一格/.test(text)) {
    const adjacent = adjacentUnit(
      unit,
      units,
      text.includes("身后一格") ? -1 : 1,
    );
    const targets = text.includes("使自身") ? [unit, adjacent] : [adjacent];
    for (const target of targets.filter(Boolean)) {
      const amount = text.includes("售出价格")
        ? (target.sellPrice || 1) * elite
        : Number(/层数\+(\d+)/.exec(text)[1]);
      add(memberships(target), amount);
    }
  } else if (text.includes("使整备区每名干员")) {
    for (const target of units.filter((item) => item.x === undefined)) {
      add(memberships(target), Number(/层数\+(\d+)/.exec(text)[1]));
    }
  } else if (/自身(所属|已激活的)盟约层数\+/.test(text)) {
    add(
      memberships(unit),
      Number(/层数\+(\d+)/.exec(text)[1]),
      !text.includes("无需激活"),
    );
  } else if (/(核心|附加)盟约层数\+/.test(text)) {
    const group = text.includes("核心盟约") ? "core" : "additional";
    add(
      Object.keys(version.covenants).filter(
        (name) => version.covenants[name].group === group,
      ),
      Number(/层数\+(\d+)/.exec(text)[1]),
    );
  } else if (text.includes("等同于当前调度中心等级")) {
    add(
      [...text.matchAll(/【([^】]+)】/g)].map((match) => match[1]),
      level * elite,
      false,
    );
  } else {
    let times = 1;
    if (text.includes("每进行过1次刷新")) times = refreshes;
    else if (text.includes("每获得过一名干员")) times = obtained;
    else if (text.includes("每消耗3资金")) times = Math.floor(spent / 3);
    else if (text.includes("不同阶"))
      times = new Set(
        deployed
          .filter((item) => memberships(item).includes("维多利亚"))
          .map((item) => version.operators[item.name].tier),
      ).size;
    else if (text.includes("场上每有一名携带装备"))
      times = deployed.filter((item) => item.equipments?.length).length;
    else if (text.includes("整备区每有一名"))
      times = units.length - deployed.length;
    else if (text.includes("同一行每有1名"))
      times = deployed.filter((item) => item.y === unit.y).length;
    for (const match of text.matchAll(
      /((?:【[^】]+】)+)层数\+(\d+)(?:（每(?:回合|场战斗)至多叠加(\d+)层）)?/g,
    )) {
      const names = [...match[1].matchAll(/【([^】]+)】/g)].map(
        (item) => item[1],
      );
      add(
        names,
        Math.min(Number(match[2]) * times, Number(match[3] || Infinity)),
        text.includes("已激活"),
      );
    }
  }
  const cap = /每(?:回合|场战斗)至多叠加(\d+)层/.exec(text);
  const separateCaps = /至多叠加(\d+)层、(\d+)层/.exec(text);
  const orderedNames = [...text.matchAll(/【([^】]+)】/g)].map((m) => m[1]);
  if (context.battleEvents !== undefined) {
    for (const name of Object.keys(changes))
      changes[name] = Math.min(
        changes[name] * context.battleEvents,
        Number(
          separateCaps?.[orderedNames.indexOf(name) + 1] ??
            cap?.[1] ??
            Infinity,
        ),
      );
  }
  return changes;
}

export function obtainedEquipment(unit, trait, equipments) {
  const text = traitDescription(unit, trait);
  const names = Object.keys(equipments).filter((name) => text.includes(name));
  if (!names.length) return null;
  if (text.includes("小概率")) {
    return {
      choices: Object.keys(equipments).filter((name) =>
        unit.copies === 3
          ? name.endsWith("维式重锤") && name !== "维式重锤"
          : name.endsWith("维式重锤") && name !== "终极维式重锤",
      ),
    };
  }
  return {
    names,
    count: /获得[两二2]/.test(text) || text.includes("重复一次") ? 2 : 1,
  };
}
