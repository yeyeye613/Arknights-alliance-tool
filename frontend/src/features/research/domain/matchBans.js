import { isBannedByCovenants } from "@/features/roster/domain/filterOperators";
import { getCovenantsByGroup } from "@/entities/covenant";

export const BAN_PER_GROUP = 5;
const NON_BANNABLE = ["协防干员", "独行", "绝技", "投资人", "调和"];

export function banCandidates(version) {
  return ["core", "additional"].map(group =>
    getCovenantsByGroup(version, group).filter(name => !NON_BANNABLE.includes(name)),
  );
}

export function operatorPoolAfterBans(operators, state) {
  return Object.fromEntries(Object.entries(operators).filter(([, op]) =>
    !isBannedByCovenants(op.covenants ?? [], state),
  ));
}

function combinations(names, count, start = 0, selected = []) {
  if (!count) return [selected];
  const result = [];
  for (let i = start; i <= names.length - count; i++) {
    result.push(...combinations(names, count - 1, i + 1, [...selected, names[i]]));
  }
  return result;
}

// Hard requirements are separate from the pool and the sampling policy.
// A possible future preference may rank valid results, not reject them here.
export function sampleBans(groups, state, operators, requirements = {}, random = Math.random) {
  const { requiredCovenants = [], requiredOperators = [] } = requirements;
  const candidates = groups.map(group => group.filter(name => !requiredCovenants.includes(name)));
  if (candidates.some(group => group.length < BAN_PER_GROUP)) return null;
  if (!requiredOperators.length) {
    return candidates.flatMap(group => Array.from({ length: BAN_PER_GROUP }, () =>
      group.splice(Math.floor(random() * group.length), 1)[0],
    ));
  }
  const protectedCovenants = requiredOperators.map(name => operators[name].covenants ?? []);
  const [coreOptions, additionalOptions] = candidates.map(group => combinations(group, BAN_PER_GROUP));
  let validCount = 0;
  let drawn = null;
  for (const core of coreOptions) {
    for (const additional of additionalOptions) {
      const banned = [...core, ...additional];
      const candidateState = { ...state, banned };
      if (protectedCovenants.some(list => isBannedByCovenants(list, candidateState))) continue;
      if (random() * ++validCount < 1) drawn = banned;
    }
  }
  return drawn;
}
