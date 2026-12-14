import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";

import SelfOperatorDialog from "@/features/roster/components/SelfOperatorDialog.vue";
import { useGameVersion } from "@/features/game-version/composables/useGameVersion.js";
import {
  getGameVersion,
  getOperatorTier,
  getOperatorCovenants,
  getSelfOperatorCandidates,
} from "@/data/versions.js";

const mountDialog = (props = {}) =>
  mount(SelfOperatorDialog, {
    props: { show: true, selectedOperators: [], ...props },
  });

describe("自选干员配额", () => {
  it.each([
    ["mengyue-up", 2], ["mengyue", 2], ["guicheng", 6], ["guicheng-12-02", 6],
  ])("%s 五阶和六阶各限 %i 名", async (id, limit) => {
    useGameVersion().setVersion(id);
    const wrapper = mountDialog();
    const cards = wrapper.findAll(".operator-card").filter((card) =>
      getOperatorTier(card.find("img").attributes("alt"), getGameVersion(id)) !== "Ⅴ",
    );
    for (const card of cards.slice(0, limit)) {
      await card.trigger("click");
      await card.trigger("click");
    }
    for (const card of cards.slice(limit, 2 * limit)) await card.trigger("click");
    await cards[limit].trigger("click");
    await cards[2 * limit].trigger("click");
    expect(wrapper.findAll(".operator-card.tier-five")).toHaveLength(limit);
    expect(wrapper.findAll(".operator-card.tier-six")).toHaveLength(limit);
    expect(wrapper.emitted("notify")).toEqual([
      [`六阶自选干员最多只能选择 ${limit} 名`],
      [`五阶自选干员最多只能选择 ${limit} 名`],
    ]);
  });

  it("再点一次回到未选择，配额随之释放", async () => {
    const wrapper = mountDialog();
    const card = wrapper.findAll(".operator-card")[0];

    await card.trigger("click");
    expect(wrapper.findAll(".operator-card.tier-five")).toHaveLength(1);

    await card.trigger("click");
    expect(wrapper.findAll(".operator-card.tier-six")).toHaveLength(1);

    await card.trigger("click");
    expect(wrapper.findAll(".operator-card.tier-five")).toHaveLength(0);
    expect(wrapper.findAll(".operator-card.tier-six")).toHaveLength(0);
  });
});

describe("自选候选范围", () => {
  it("候选数随版本变化：上半 111、下半 98、规程 81", () => {
    const counts = {
      "mengyue-up": 111,
      mengyue: 98,
      guicheng: 81,
    };
    for (const [id, count] of Object.entries(counts)) {
      expect(getSelfOperatorCandidates(getGameVersion(id))).toHaveLength(count);
    }
  });

  it("候选不含本版预设干员", () => {
    for (const id of ["mengyue-up", "mengyue", "guicheng"]) {
      const version = getGameVersion(id);
      const overlap = getSelfOperatorCandidates(version).filter(
        (name) => version.operators[name],
      );
      expect(overlap).toEqual([]);
    }
  });

  it("盟约按当前版本派生：拉特兰在规程归入协防", () => {
    // 莫斯提马在上半 / 下半是拉特兰，规程取消了拉特兰这个核心盟约
    expect(getOperatorCovenants("莫斯提马", getGameVersion("mengyue-up"))).toEqual(["拉特兰"]);
    expect(getOperatorCovenants("莫斯提马", getGameVersion("guicheng"))).toEqual(["协防干员"]);
    // 卡西米尔是下半新增的核心盟约
    expect(getOperatorCovenants("玛恩纳", getGameVersion("mengyue-up"))).toEqual(["协防干员"]);
    expect(getOperatorCovenants("玛恩纳", getGameVersion("mengyue"))).toEqual(["卡西米尔"]);
  });

  it("候选卡片显示本版盟约", async () => {
    useGameVersion().setVersion("guicheng");
    const wrapper = mountDialog();
    const tags = wrapper.findAll(".covenant-tag").map((tag) => tag.text());
    expect(tags.length).toBeGreaterThan(0);
    expect(tags).toContain("协防干员");
    wrapper.unmount();
  });

  it("所属盟约被 Ban 的候选置灰且不能选", async () => {
    useGameVersion().setVersion("guicheng");
    const wrapper = mountDialog({ banned: ["炎"] });
    const blocked = wrapper
      .findAll(".operator-card")
      .filter((card) => card.classes("disabled"));
    expect(blocked.length).toBeGreaterThan(0);
    // 协防干员没被 Ban，仍然可选
    expect(wrapper.findAll(".operator-card:not(.disabled)").length).toBeGreaterThan(0);
    wrapper.unmount();
  });
});
