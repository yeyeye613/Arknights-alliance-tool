import { afterEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import ResearchPanel from "@/features/research/components/ResearchPanel.vue";

const operators = { A: { tier: "Ⅰ" }, B: { tier: "Ⅱ" } };
const equipments = {
  盾牌: { tier: 1, price: 1, base: "防御力+20%" },
  重锤: { tier: 2, price: 2, base: "攻击力+20%" },
};
const wrappers = [];
function setup() {
  vi.spyOn(Math, "random").mockReturnValue(0);
  const wrapper = mount(ResearchPanel, {
    props: {
      operators,
      equipments,
      covenants: Object.fromEntries(
        ["远见", "投资人", "奇迹", "炎"].map((name) => [
          name,
          { group: name === "炎" ? "core" : "additional", activateCount: 2 },
        ]),
      ),
    },
  });
  wrappers.push(wrapper);
  return wrapper;
}
function pointer(target, type, x = 10, y = 10) {
  target.dispatchEvent(
    new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y }),
  );
}
function targetCell(wrapper, id) {
  const cell = wrapper.find(`[data-cell="${id}"]`);
  document.elementFromPoint = () => cell.element;
  return cell;
}
afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("规程对局操作", () => {
  it("装备独立于干员栏，购买扣款入包，冻结保留装备、空位跨回合补齐", async () => {
    const wrapper = setup();
    expect(wrapper.findAll(".operator-card")).toHaveLength(3);
    expect(wrapper.findAll(".equipment-card")).toHaveLength(1);
    expect(wrapper.find(".equipment-card").text()).toContain("盾牌");
    await wrapper.find(".equipment-card").trigger("click");
    expect(wrapper.find(".funds strong").text()).toBe("3");
    expect(wrapper.find(".equipment-card").classes()).toContain("empty");
    expect(wrapper.find(".equipment-inventory").text()).toContain("盾牌 ×1");
    expect(wrapper.find(".feedback").text()).toContain("已购买 盾牌");
    await wrapper.find(".equipment-card").trigger("click");
    expect(wrapper.find(".funds strong").text()).toBe("3");
    await wrapper.find(".freeze-button").trigger("click");
    await wrapper.find(".next-round").trigger("click");
    expect(wrapper.find(".equipment-card").text()).toContain("盾牌");
    expect(wrapper.find(".timeline-stats tbody tr").findAll("td").map(td => td.text())).toEqual(["0（0）", "2", "3"]);
    await wrapper.find(".upgrade-button").trigger("click");
    vi.mocked(Math.random).mockReturnValue(0.99);
    await wrapper.find(".freeze-button").trigger("click");
    await wrapper.find(".next-round").trigger("click");
    expect(wrapper.find(".equipment-card").text()).toContain("盾牌");
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.find(".equipment-card").text()).toContain("重锤");
    expect(wrapper.find(".equipment-inventory").text()).toContain("盾牌 ×1");
  });

  it("升至五、六级均有五个干员栏及独立装备栏，奇迹仍保底最右干员", async () => {
    const wrapper = setup();
    await wrapper.find("#extra-income").setValue(100);
    await wrapper.find(".income-form").trigger("submit");
    for (const count of [4, 4, 5, 5, 5]) {
      await wrapper.find(".upgrade-button").trigger("click");
      expect(wrapper.findAll(".operator-card")).toHaveLength(count);
      expect(wrapper.findAll(".equipment-card")).toHaveLength(1);
    }
    await wrapper.find("#research-tab-settlement").trigger("click");
    await wrapper.find('[aria-label="奇迹层数"]').setValue(100);
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.findAll(".shop-card").at(-1).classes()).toContain(
      "guaranteed",
    );
    expect(wrapper.find(".equipment-card").classes()).not.toContain(
      "guaranteed",
    );
  });

  it("装备资金不足时禁用购买并显示差额", async () => {
    const wrapper = setup();
    await wrapper.findAll(".operator-card")[0].trigger("click");
    await wrapper.findAll(".operator-card")[1].trigger("click");
    expect(
      wrapper.find(".equipment-card").attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.find(".equipment-card").text()).toContain("还差 1 资金");
    expect(wrapper.find(".equipment-inventory").text()).toBe("");
  });
  it("研究侧栏保留策略轴和听牌概率入口，不再包含盟约页", () => {
    const wrapper = setup();
    expect(wrapper.find("#research-tab-history").exists()).toBe(true);
    expect(wrapper.find("#research-tab-teammates").exists()).toBe(false);
    expect(wrapper.find("#research-tab-probability").exists()).toBe(true);
    expect(wrapper.find("#research-tab-effects").exists()).toBe(false);
  });
  it("晋升保留站位，选择免费奖励后关闭奖励弹窗", async () => {
    const wrapper = setup();
    const dialog = wrapper.find(".reward-dialog").element;
    dialog.showModal = vi.fn(() => dialog.setAttribute("open", ""));
    dialog.close = vi.fn(() => dialog.removeAttribute("open"));
    await wrapper.find("#extra-income").setValue(10);
    await wrapper.find(".income-form").trigger("submit");
    await wrapper.findAll(".operator-card")[0].trigger("click");
    await wrapper.find(".unit-select").trigger("click");
    await wrapper.find('[data-cell="1,0"]').trigger("click");
    await wrapper.findAll(".operator-card")[1].trigger("click");
    await wrapper.findAll(".operator-card")[2].trigger("click");
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(wrapper.find('[data-cell="1,0"] .elite').text()).toBe("精锐");
    expect(wrapper.findAll(".unit")).toHaveLength(0);
    await wrapper.find(".reward button").trigger("click");
    expect(wrapper.find(".unit").text()).toContain("B");
    expect(dialog.close).toHaveBeenCalledOnce();
  });
  it("购买立即反馈资金和整备区，第 2 回合升至 2 级花费 4 资金", async () => {
    const wrapper = setup();
    await wrapper.find(".operator-card").trigger("click");
    expect(wrapper.find(".feedback").text()).toContain("已招募 A");
    expect(wrapper.findAll(".unit")).toHaveLength(1);
    expect(wrapper.find(".funds strong").text()).toBe("2");
    await wrapper.find(".next-round").trigger("click");
    expect(wrapper.find(".funds strong").text()).toBe("5");
    expect(wrapper.find(".upgrade-button").text()).toContain("升级 · 4");
    await wrapper.find(".upgrade-button").trigger("click");
    expect(wrapper.find(".funds strong").text()).toBe("1");
    expect(wrapper.find(".section-head").text()).toContain("2 级");
  });

  it("冻结状态有持续反馈，跨回合保留原卡并补齐购买空位", async () => {
    const wrapper = setup();
    await wrapper.find(".operator-card").trigger("click");
    await wrapper.find(".freeze-button").trigger("click");
    expect(wrapper.find(".freeze-button").attributes("aria-pressed")).toBe(
      "true",
    );
    expect(wrapper.find(".shop").classes()).toContain("frozen");
    expect(wrapper.find(".feedback").text()).toContain("商店已冻结");
    await wrapper.find(".next-round").trigger("click");
    expect(wrapper.findAll(".operator-card.empty")).toHaveLength(0);
    expect(wrapper.find(".freeze-button").attributes("aria-pressed")).toBe(
      "false",
    );
    expect(wrapper.find(".feedback").text()).toContain("冻结已解除");
  });

  it("奇迹从 99 到 100 层后刷新，最右栏固定为本阶干员", async () => {
    const wrapper = setup();
    await wrapper.find(".next-round").trigger("click");
    await wrapper.find(".upgrade-button").trigger("click");
    await wrapper.find("#research-tab-settlement").trigger("click");
    await wrapper.find('[aria-label="奇迹层数"]').setValue(99);
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.findAll(".operator-card").at(-1).text()).toContain("A");
    await wrapper.find("#research-tab-history").trigger("click");
    await wrapper.find("#extra-income").setValue(2);
    await wrapper.find(".income-form").trigger("submit");
    await wrapper.find("#research-tab-settlement").trigger("click");
    await wrapper.find('[aria-label="奇迹层数"]').setValue(100);
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.findAll(".operator-card").at(-1).text()).toContain("B");
    expect(wrapper.find(".feedback").text()).toContain("本阶保底");
  });

  it("拖动持续经过多个格子，松手落在最终格，并可继续移动及选择朝向", async () => {
    const wrapper = setup();
    await wrapper.find(".operator-card").trigger("click");
    pointer(wrapper.find(".unit-select").element, "pointerdown");
    targetCell(wrapper, "1,0");
    pointer(window, "pointermove", 30, 40);
    await nextTick();
    expect(wrapper.find('[data-cell="1,0"]').classes()).toContain("target");
    targetCell(wrapper, "4,2");
    pointer(window, "pointermove", 90, 60);
    pointer(window, "pointerup", 90, 60);
    await nextTick();
    expect(wrapper.find('[data-cell="4,2"]').classes()).toContain("occupied");
    expect(wrapper.find('[data-cell="1,0"]').classes()).not.toContain(
      "occupied",
    );
    expect(wrapper.findAll(".unit")).toHaveLength(0);
    await wrapper.find('[aria-label="朝上"]').trigger("click");
    expect(wrapper.find('[data-cell="4,2"] .direction').text()).toBe("↑");
    pointer(wrapper.find('[data-cell="4,2"]').element, "pointerdown");
    targetCell(wrapper, "3,0");
    pointer(window, "pointermove", 40, 50);
    pointer(window, "pointerup", 40, 50);
    await nextTick();
    expect(wrapper.find('[data-cell="3,0"] .direction').text()).toBe("↑");
  });

  it("非法格、地图外、取消手势均保留原位；拖回整备区可以撤下", async () => {
    const wrapper = setup();
    await wrapper.find(".operator-card").trigger("click");
    await wrapper.find(".unit-select").trigger("click");
    await wrapper.find('[data-cell="1,0"]').trigger("click");
    for (const mode of ["invalid", "outside", "cancel"]) {
      pointer(wrapper.find('[data-cell="1,0"]').element, "pointerdown");
      if (mode === "outside") document.elementFromPoint = () => null;
      else targetCell(wrapper, mode === "invalid" ? "0,0" : "2,0");
      pointer(window, "pointermove", 40, 60);
      pointer(
        window,
        mode === "cancel" ? "pointercancel" : "pointerup",
        40,
        60,
      );
      await nextTick();
      expect(wrapper.find('[data-cell="1,0"]').classes()).toContain("occupied");
      expect(wrapper.findAll(".research-drag-ghost")).toHaveLength(0);
    }
    pointer(wrapper.find('[data-cell="1,0"]').element, "pointerdown");
    document.elementFromPoint = () => wrapper.find(".bench").element;
    pointer(window, "pointermove", 50, 80);
    pointer(window, "pointerup", 50, 80);
    await nextTick();
    expect(wrapper.findAll(".occupied")).toHaveLength(0);
    expect(wrapper.findAll(".unit")).toHaveLength(1);
  });

  it("已占用格不覆盖干员，切图后按新地图部署格重新部署", async () => {
    const wrapper = setup();
    await wrapper.findAll(".operator-card")[0].trigger("click");
    await wrapper.findAll(".operator-card")[1].trigger("click");
    await wrapper.findAll(".unit-select")[0].trigger("click");
    await wrapper.find('[data-cell="1,0"]').trigger("click");
    pointer(wrapper.find(".unit-select").element, "pointerdown");
    targetCell(wrapper, "1,0");
    pointer(window, "pointermove", 40, 60);
    pointer(window, "pointerup", 40, 60);
    await nextTick();
    expect(wrapper.find(".feedback").text()).toContain("该格已有干员");
    expect(wrapper.findAll(".occupied")).toHaveLength(1);
    expect(wrapper.findAll(".unit")).toHaveLength(1);
    await wrapper.find('[aria-label="选择战场"]').setValue("04");
    expect(wrapper.findAll(".unit")).toHaveLength(2);
    expect(wrapper.find('[data-cell="1,0"]').classes()).not.toContain(
      "deployable",
    );
  });

  it("出售更新资金和反馈，队友占池与概率位于独立侧栏", async () => {
    const wrapper = setup();
    await wrapper.find(".operator-card").trigger("click");
    await wrapper.find(".unit-sell").trigger("click");
    expect(wrapper.find(".funds strong").text()).toBe("3");
    expect(wrapper.find(".feedback").text()).toContain("已出售 A");
    await wrapper.find("#research-tab-probability").trigger("click");
    await wrapper.find(".odds-inputs select").setValue(2);
    await wrapper.find('[aria-label="搜索听牌干员"]').setValue("A");
    await wrapper.find(".target-matches button").trigger("click");
    await wrapper.find('[aria-label="搜索听牌干员"]').setValue("B");
    await wrapper.find(".target-matches button").trigger("click");
    expect(wrapper.findAll(".listen-row")).toHaveLength(2);
    const before = wrapper.find(".listen-row small").text();
    await wrapper.find('[aria-label="A 队友占池"]').setValue(2);
    expect(wrapper.find(".listen-row small").text()).not.toBe(before);
    await wrapper.find('[aria-label="D 几次"]').setValue(0);
    await wrapper.find('[aria-label="自定义至少购入张数"]').setValue(0);
    expect(
      wrapper.findAll(".odds-results strong").map((node) => node.text()),
    ).toEqual(["0%", "0%", "100%"]);
    await wrapper.find('[aria-label="移除听牌 A"]').trigger("click");
    expect(wrapper.find(".teammate-list").text()).toContain("×2");
  });

  it("随机 Ban 各选五项，手动解除后按组提示缺额", async () => {
    const wrapper = setup();
    const covenants = Object.fromEntries(["core", "additional"].flatMap(group =>
      Array.from({ length: 7 }, (_, i) => [group + i, { group }]),
    ));
    await wrapper.setProps({ covenants });
    await wrapper.find("#research-tab-probability").trigger("click");
    expect(wrapper.find(".ban-note").text()).toContain("阵营还差 5 个");
    await wrapper.find(".ban-controls button").trigger("click");
    expect(wrapper.find(".ban-controls").text()).toContain("阵营 5/5 · 盟约 5/5");
    expect(wrapper.find(".ban-note").exists()).toBe(false);
    await wrapper.find('.target-filters [title="core0"]').trigger("click");
    expect(wrapper.find(".ban-note").text()).toContain("阵营还差 1 个");
    vi.mocked(Math.random).mockReturnValue(0.99);
    await wrapper.find(".ban-controls button").trigger("click");
    expect(wrapper.find(".ban-note").exists()).toBe(false);
    expect(wrapper.find(".target-summary").text()).toContain("Ban core6");
    expect(wrapper.find(".target-summary").text()).not.toContain("Ban additional0");
  });

  it("Ban 阵营移除目标、商店副本和队友占池，解禁后重新入池", async () => {
    const wrapper = setup();
    await wrapper.setProps({ operators: { A: { tier: "Ⅰ", covenants: ["炎"] }, B: { tier: "Ⅰ" } } });
    await wrapper.find("#research-tab-probability").trigger("click");
    await wrapper.find(".target-matches button").trigger("click");
    await wrapper.find('[aria-label="A 队友占池"]').setValue(2);
    const faction = wrapper.find('.target-filters [title="炎"]');
    await faction.trigger("click");
    expect(wrapper.find(".pool-math").text()).toContain("46 张");
    await faction.trigger("click");
    expect(wrapper.find(".pool-math").text()).toContain("24 张");
    expect(wrapper.findAll(".listen-row")).toHaveLength(0);
    expect(wrapper.find(".teammate-list").text()).toBe("");
    expect(wrapper.findAll(".teammate-form option").map(item => item.text())).toEqual(["B"]);
    expect(wrapper.findAll(".operator-card .card-caption strong").map(item => item.text())).toEqual(["B", "B", "B"]);
    await faction.trigger("click");
    expect(wrapper.find(".pool-math").text()).toContain("48 张");
  });

  it("存档保留各阶 D 数、所见张数和队友占池配置，按回合带入概率", async () => {
    const wrapper = setup();
    await wrapper.find("#extra-income").setValue(10);
    await wrapper.find(".income-form").trigger("submit");
    await wrapper.find(".refresh-button").trigger("click");
    await wrapper.find(".refresh-button").trigger("click");
    await wrapper.find(".upgrade-button").trigger("click");
    await wrapper.find(".refresh-button").trigger("click");
    await wrapper.find("#research-tab-probability").trigger("click");
    await wrapper.findAll(".target-matches button")[0].trigger("click");
    await wrapper.find('[aria-label="A 队友占池"]').setValue(1);
    await wrapper.find('[aria-label="A 队友占池"]').setValue(2);
    await wrapper.find(".next-round").trigger("click");
    await wrapper.find(".refresh-button").trigger("click");
    await wrapper.find("#research-tab-history").trigger("click");
    expect(wrapper.find(".history").text()).not.toContain("已录入队友持有");
    await wrapper.get(".timeline-controls button").trigger("click");
    const reopened = setup();
    const selects = () => reopened.findAll(".timeline-controls select");
    await selects()[0].setValue(0);
    await selects()[1].setValue(1);
    const row = (index) => reopened.findAll(".timeline-stats tbody tr")[index].findAll("td").map(td => td.text());
    expect(row(0)).toEqual(["2（0）", "1", "9"]);
    expect(row(1)).toEqual(["1（0）", "0", "4"]);
    expect(reopened.findAll(".history h3").map(h3 => h3.text())).toEqual(["第 1 回合"]);
    await reopened.findAll('#research-pane-history > button')[0].trigger("click");
    await reopened.findAll(".target-matches button")[0].trigger("click");
    expect(reopened.find(".odds-results h4").text()).toBe("3 刷累计购入");
    expect(reopened.find('[aria-label="A 队友占池"]').element.value).toBe("2");
    expect(reopened.find(".odds-results").text()).toContain("模拟估算");
  });

  it("开局免 Ban 项不参与抽取，实际 Ban 位和本局自选干员随记录恢复", async () => {
    const wrapper = setup();
    await wrapper.setProps({
      selfCandidates: ["新A", "新B", "新C"].map(name => ({ name, tier: "Ⅴ", covenants: ["独行"] })),
      covenants: Object.fromEntries([
        ...["core", "additional"].flatMap(group => Array.from({ length: 5 }, (_, i) => [group + i, { group }])),
        ...["绝技", "投资人", "独行", "协防干员"].map(name => [name, { group: "additional" }]),
      ]),
    });
    await wrapper.find("#research-tab-opening").trigger("click");
    const fieldsets = wrapper.findAll("fieldset");
    expect(fieldsets.flatMap(group => group.findAll("input"))).toHaveLength(10);
    const self = wrapper.findAll("#research-pane-opening details input");
    await self[0].setValue(true);
    await self[1].setValue(true);
    expect(self[2].element.disabled).toBe(true);
    await wrapper.find(".ban-controls button").trigger("click");
    expect(fieldsets.flatMap(group => group.findAll("input")).every(box => box.element.checked)).toBe(true);
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.find(".ban-controls button").element.disabled).toBe(true);
    await wrapper.setProps({ selfCandidates: [] });
    await wrapper.find("#research-tab-history").trigger("click");
    await wrapper.get(".timeline-controls button").trigger("click");
    const saved = JSON.parse(localStorage.getItem("arknights_research_archives_guicheng"))[0];
    expect(saved.bans).toHaveLength(10);
    expect(Object.keys(saved.operators)).toEqual(["A", "B", "新A", "新B"]);
    const reopened = setup();
    await reopened.find(".timeline-controls select").setValue(0);
    await reopened.find('#research-pane-history > button').trigger("click");
    expect(reopened.find("#research-pane-probability").text()).toContain("已 Ban：core0、core1");
  });

  it("装备包可选干员穿戴和卸下，地图上的出售角标不会触发拖动", async () => {
    const wrapper = setup();
    await wrapper.find(".operator-card").trigger("click");
    await wrapper.find(".equipment-card").trigger("click");
    const dialog = wrapper.find(".equipment-dialog").element;
    dialog.showModal = vi.fn();
    await wrapper.find(".equipment-bag-button").trigger("click");
    expect(dialog.showModal).toHaveBeenCalledOnce();
    await wrapper.find('[aria-label="穿戴 盾牌"]').trigger("click");
    expect(wrapper.find(".unit .equipment-icons img").attributes("alt")).toBe(
      "盾牌",
    );
    expect(wrapper.find(".equipment-inventory").text()).toBe("");
    await wrapper.find('[aria-label="卸下 盾牌"]').trigger("click");
    expect(wrapper.find(".equipment-inventory").text()).toContain("盾牌 ×1");
    await wrapper.find('[aria-label="穿戴 盾牌"]').trigger("click");
    await wrapper.find(".unit-select").trigger("click");
    await wrapper.find('[data-cell="1,0"]').trigger("click");
    const sell = wrapper.find(".cell-wrapper .unit-sell");
    expect(sell.text()).toBe("×");
    pointer(sell.element, "pointerdown");
    await sell.trigger("click");
    expect(wrapper.findAll(".occupied")).toHaveLength(0);
    expect(wrapper.find(".equipment-inventory").text()).toContain("盾牌 ×1");
    expect(wrapper.find(".feedback").text()).toContain("已出售 A");
  });

  it("结算侧栏可校正远见和投资人层数，远见资金即时显示", async () => {
    const wrapper = setup();
    await wrapper.find("#research-tab-settlement").trigger("click");
    await wrapper.find('[aria-label="远见层数"]').setValue(20);
    expect(wrapper.find(".funds strong").text()).toBe("8");
    await wrapper.find('[aria-label="投资人层数"]').setValue(100);
    expect(wrapper.findAll(".control-item img")).toHaveLength(3);
    await wrapper.findAll(".view-btn")[1].trigger("click");
    expect(wrapper.findAll(".control-item img")).toHaveLength(0);
    expect(wrapper.find(".control-grid").text()).toContain("奇迹");
    await wrapper.find(".group-switch button").trigger("click");
    await wrapper.find('[aria-label="炎层数"]').setValue(8);
    await wrapper.findAll(".group-switch button")[1].trigger("click");
    expect(wrapper.find('[aria-label="远见层数"]').element.value).toBe("20");
  });

  it("同回合连续招募合计花费，刷新和新商店只占一行", async () => {
    const wrapper = setup();
    await wrapper.find("#extra-income").setValue(5);
    await wrapper.find(".income-form").trigger("submit");
    await wrapper.findAll(".operator-card")[0].trigger("click");
    await wrapper.findAll(".operator-card")[1].trigger("click");
    expect(wrapper.findAll(".history li").at(-1).text()).toContain(
      "已招募 A、A −4",
    );
    const count = wrapper.findAll(".history li").length;
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.findAll(".history li")).toHaveLength(count + 1);
    expect(wrapper.findAll(".history li").at(-1).text()).toContain(
      "刷新 ｜ 商店：",
    );
  });
  it("结算卡片按层数预览效果，激活取决于场上和整备区的不同干员", async () => {
    const wrapper = setup();
    await wrapper.setProps({
      operators: {
        A: { tier: "Ⅰ", covenants: ["炎", "奇迹", "远见", "投资人"] },
        B: operators.B,
      },
      covenants: Object.fromEntries(
        ["炎", "奇迹", "远见", "投资人"].map((name) => [
          name,
          { group: name === "炎" ? "core" : "additional", activateCount: 1 },
        ]),
      ),
    });
    await wrapper.find("#research-tab-settlement").trigger("click");
    const card = (name) =>
      wrapper.get(`[aria-label="${name}层数"]`).element.closest("label")
        .textContent;
    await wrapper.get('[aria-label="奇迹层数"]').setValue(1);
    expect(card("奇迹")).toMatch(/未激活.*18.25%/s);
    await wrapper.get('[aria-label="投资人层数"]').setValue(100);
    expect(card("投资人")).toMatch(/未激活.*×3/s);
    await wrapper.find(".operator-card").trigger("click");
    for (const name of ["远见", "奇迹", "投资人"])
      expect(card(name)).toContain("已激活");
    await wrapper.find(".group-switch button").trigger("click");
    expect(card("炎")).toContain("未激活");
    await wrapper.find(".unit-select").trigger("click");
    await wrapper.get('[data-cell="1,0"]').trigger("click");
    expect(card("炎")).toContain("已激活");
    await wrapper.get(".next-round").trigger("click");
    await wrapper.get("#research-tab-history").trigger("click");
    const rows = wrapper
      .findAll(".history section")
      .at(-1)
      .findAll("li")
      .map((row) => row.text());
    expect(rows).toEqual([
      "资金重置为 5 · 商店已自动刷新",
      expect.stringMatching(/^商店：/),
    ]);
  });
  it("调整站位只在回合结束时记录一次最终格位与朝向", async () => {
    const wrapper = setup();
    await wrapper.find(".operator-card").trigger("click");
    const count = wrapper.findAll(".history li").length;
    await wrapper.find(".unit-select").trigger("click");
    await wrapper.find('[data-cell="1,0"]').trigger("click");
    await wrapper.find('[data-cell="4,2"]').trigger("click");
    await wrapper.find('[aria-label="朝上"]').trigger("click");
    expect(wrapper.findAll(".history li")).toHaveLength(count);
    await wrapper.find(".next-round").trigger("click");
    const snapshots = wrapper
      .findAll(".history li")
      .filter((row) => row.text().includes("最终站位"));
    expect(snapshots).toHaveLength(1);
    expect(wrapper.findAll(".history h3").map((title) => title.text())).toEqual(
      ["第 1 回合", "第 2 回合"],
    );
    expect(snapshots[0].text()).toContain("A（5,3 ↑）");
  });
});
