/**
 * 自选干员的阶数配额
 *
 * 规则值只在组件里定义一次（MAX_SELF_PER_TIER），模板文案、计数标签、
 * 判断分支都用它插值——改配额不该漏改其中一处。
 *
 * 另外锁住提示通道：超额时通过 notify 事件提示，不再是阻塞式 alert
 * （jsdom 里 alert 会被静默忽略，改前这个分支等于没有提示）。
 */
import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";

import SelfOperatorDialog from "@/features/roster/components/SelfOperatorDialog.vue";
import { useGameVersion } from "@/features/game-version/composables/useGameVersion.js";
import {
  getGameVersion,
  getOperatorCovenants,
  getSelfOperatorCandidates,
} from "@/data/versions.js";

const mountDialog = (props = {}) =>
  mount(SelfOperatorDialog, {
    props: { show: true, selectedOperators: [], ...props },
  });

describe("自选干员配额", () => {
  it("五阶选满后再点不发散：不加入，并发出 notify", async () => {
    const wrapper = mountDialog();
    const cards = wrapper.findAll(".operator-card");
    expect(cards.length).toBeGreaterThan(3);

    await cards[0].trigger("click");
    await cards[1].trigger("click");
    expect(wrapper.findAll(".operator-card.tier-five")).toHaveLength(2);

    await cards[2].trigger("click");

    expect(wrapper.findAll(".operator-card.tier-five")).toHaveLength(2);
    const notify = wrapper.emitted("notify");
    expect(notify).toHaveLength(1);
    expect(notify[0][0]).toContain("五阶");
  });

  it("六阶配额独立计算", async () => {
    const wrapper = mountDialog();
    const cards = wrapper.findAll(".operator-card");

    // 第一次点进五阶，第二次点升到六阶
    await cards[0].trigger("click");
    await cards[0].trigger("click");
    await cards[1].trigger("click");
    await cards[1].trigger("click");
    expect(wrapper.findAll(".operator-card.tier-six")).toHaveLength(2);

    // 第三名先落到五阶，再想升六阶时被拦
    await cards[2].trigger("click");
    expect(wrapper.findAll(".operator-card.tier-five")).toHaveLength(1);

    await cards[2].trigger("click");

    expect(wrapper.findAll(".operator-card.tier-six")).toHaveLength(2);
    expect(wrapper.findAll(".operator-card.tier-five")).toHaveLength(1);
    const notify = wrapper.emitted("notify");
    expect(notify).toHaveLength(1);
    expect(notify[0][0]).toContain("六阶");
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
