// 从尾部求每个起点的最小排版代价。优先保持回合完整，再平衡各页留白。
export function paginate(rows, capacity) {
  const n = rows.length,
    cost = Array(n + 1).fill(Infinity),
    next = [];
  cost[n] = 0;
  for (let start = n - 1; start >= 0; start--) {
    let remaining = capacity;
    for (let end = start + 1; end <= n; end++) {
      remaining -= rows[end - 1].height;
      if (remaining < 0) break;
      if (end < n && rows[end - 1].kind === "heading") continue;
      const split = end < n && rows[end].kind !== "heading";
      const total =
        cost[end] + 1 + (remaining / capacity) ** 2 + (split ? 4 : 0);
      if (total < cost[start]) {
        cost[start] = total;
        next[start] = end;
      }
    }
  }
  if (!Number.isFinite(cost[0])) throw new Error("页面无法容纳站位图");
  const pages = [];
  for (let i = 0; i < n; i = next[i]) pages.push(rows.slice(i, next[i]));
  return pages;
}
