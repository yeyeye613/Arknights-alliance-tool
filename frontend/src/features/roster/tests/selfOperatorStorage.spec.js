/**
 * 自选干员的存储与版本隔离
 *
 * 三个赛季的自选名额是分开的（上半 / 下半 2+2，规程另算），同一个浏览器里
 * 切换版本不能互相覆盖；旧版本把名单存在单一键里，升级后要能迁移过来。
 */
import { describe, it, expect, beforeEach } from "vitest";
import { defineComponent, nextTick } from "vue";
import { mount } from "@vue/test-utils";

import { useSelfOperators } from "@/features/roster/composables/useSelfOperators.js";
import { useGameVersion } from "@/features/game-version/composables/useGameVersion.js";
import { createOperatorInstance } from "@/entities/operator";

const OLD_KEY = "arknights_selected_self_operators";
const NEW_KEY = "arknights_selected_self_operators_by_version";

/** 只为了拿到自选列表的探针组件 */
const Probe = defineComponent({
  setup() {
    const { selfOperators } = useSelfOperators();
    return { selfOperators };
  },
  template: "<div>{{ selfOperators.map((op) => op.name + op.tier).join(',') }}</div>",
});

const names = (wrapper) =>
  wrapper
    .text()
    .split(",")
    .filter(Boolean);

describe("自选干员存储", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useGameVersion().setVersion("mengyue");
  });

  it("旧键里的名单迁移到当前版本（下半）", async () => {
    window.localStorage.setItem(
      OLD_KEY,
      JSON.stringify([{ name: "Pith", tier: "Ⅵ" }]),
    );

    const wrapper = mount(Probe);
    await nextTick();

    expect(names(wrapper)).toEqual(["PithⅥ"]);

    const stored = JSON.parse(window.localStorage.getItem(NEW_KEY));
    expect(stored.mengyue).toHaveLength(1);
    expect(stored.mengyue[0].name).toBe("Pith");
  });

  it("切换版本后读到各自的名单，互不覆盖", async () => {
    const wrapper = mount(Probe);
    await nextTick();

    wrapper.vm.selfOperators = [
      createOperatorInstance({ name: "陈", tier: "Ⅵ", isSelfOperator: true }),
    ];
    await nextTick();

    useGameVersion().setVersion("guicheng");
    await nextTick();
    expect(names(wrapper)).toEqual([]);

    useGameVersion().setVersion("mengyue");
    await nextTick();
    expect(names(wrapper)).toEqual(["陈Ⅵ"]);
  });

  it("脏数据在读取时被丢弃：名字不存在、阶数非法、超配额", async () => {
    window.localStorage.setItem(
      NEW_KEY,
      JSON.stringify({
        mengyue: [
          { name: "不存在的干员", tier: "Ⅵ" },
          { name: "陈", tier: "Ⅲ" },
          { name: "陈", tier: "Ⅵ" },
          { name: "Mon3tr", tier: "Ⅵ" },
          { name: "Sharp", tier: "Ⅵ" },
        ],
      }),
    );

    const wrapper = mount(Probe);
    await nextTick();

    // 只剩「名字合法 + 阶数合法 + 每阶前两条」
    expect(names(wrapper)).toEqual(["陈Ⅵ", "Mon3trⅥ"]);
  });
});
