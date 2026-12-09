export function cycleCovenantFilter(selected, banned, name) {
  if (selected === name) return { selected: "", banned: [...banned, name] };
  if (banned.includes(name)) return { selected, banned: banned.filter(item => item !== name) };
  return { selected: name, banned };
}
