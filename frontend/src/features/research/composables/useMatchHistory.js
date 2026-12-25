import { ref } from "vue";

// 随机序列按本局保留，撤销后重复同一操作不会重新抽签。
export function useMatchHistory(state, history, finished, notify) {
  const past = [],
    future = [],
    draws = [];
  const cursor = ref(0),
    canUndo = ref(false),
    canRedo = ref(false);
  const fields = [...Object.values(state), cursor];
  function checkpoint() {
    return {
      schema: 1,
      state: Object.fromEntries(
        Object.entries(state).map(([name, field]) => [name, field.value]),
      ),
      remainingDraws: draws.slice(cursor.value),
    };
  }
  // 在新会话中加载，后续操作不能改动原存档。
  function resume(saved, entries) {
    const copy = JSON.parse(JSON.stringify({ ...saved, entries }));
    for (const [name, field] of Object.entries(state))
      field.value = copy.state[name];
    history.value = copy.entries;
    draws.push(...copy.remainingDraws);
  }
  function random() {
    const index = cursor.value++;
    return (draws[index] ??= Math.random());
  }
  // 只有末笔交易可能被连续买卖改写，历史前缀可共享。
  function snapshot() {
    const entries = history.value.slice();
    if (entries.length)
      entries[entries.length - 1] = JSON.parse(JSON.stringify(entries.at(-1)));
    return {
      data: JSON.stringify(fields.map((field) => field.value)),
      entries,
    };
  }
  function update() {
    canUndo.value = !!past.length;
    canRedo.value = !!future.length;
  }
  function action(fn) {
    return (...args) => {
      if (finished.value) return notify("对局已结束");
      const before = snapshot();
      const result = fn(...args);
      if (
        before.entries.length !== history.value.length ||
        before.data !== JSON.stringify(fields.map((field) => field.value))
      ) {
        past.push(before);
        future.length = 0;
        update();
      }
      return result;
    };
  }
  function restore(from, to, text) {
    if (!from.length) return;
    to.push(snapshot());
    const { data, entries } = from.pop();
    const values = JSON.parse(data);
    fields.forEach((field, i) => {
      field.value = values[i];
    });
    history.value = entries;
    update();
    notify(text);
  }
  return {
    checkpoint,
    resume,
    random,
    action,
    canUndo,
    canRedo,
    undo: () => restore(past, future, "已撤销"),
    redo: () => restore(future, past, "已重做"),
  };
}
