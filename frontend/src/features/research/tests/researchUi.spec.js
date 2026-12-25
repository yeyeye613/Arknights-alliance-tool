import { decodeReport } from '../domain/reportCodec.js';
import { afterEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import ResearchPanel from "@/features/research/components/ResearchWorkspace.vue";

const operators = { A: { tier: "Ⅰ" }, B: { tier: "Ⅱ" } };
const equipments = {
  盾牌: { tier: 1, price: 1, base: "防御力+20%" },
  重锤: { tier: 2, price: 2, base: "攻击力+20%" },
};
const wrappers = [];
function mountResearch() {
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
async function startWithoutBan(wrapper) {
  await button(wrapper, "跳过 Ban").trigger("click");
  await button(wrapper, "确认战场").trigger("click");
  if (!wrapper.find(".shop").exists()) await button(wrapper, "进入第 1 回合").trigger("click");
  return wrapper;
}
async function setup() {
  return startWithoutBan(mountResearch());
}
function button(wrapper, text) {
  return wrapper.findAll("button").find(node => node.text() === text);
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
  it('指定 Ban 每组最多五个，不显示调和；指定战场后无自选直接开局', async () => {
    const wrapper = mountResearch();
    await wrapper.setProps({covenants:{...Object.fromEntries(Array.from({length:6},(_,i)=>['组'+i,{ group:'core' }])), 调和:{group:'additional'}}});
    await button(wrapper,'指定 Ban').trigger('click');
    const boxes = wrapper.findAll('.opening-flow fieldset input');
    expect(boxes).toHaveLength(6);
    for (const box of boxes.slice(0,5)) await box.setValue(true);
    expect(boxes[5].element.disabled).toBe(true);
    await button(wrapper,'确认指定 Ban').trigger('click');
    await wrapper.get('[aria-label="选择战场"]').setValue('03');
    await button(wrapper,'确认战场').trigger('click');
    expect(wrapper.get('.board-field').text()).toContain('#03');
    const dialog = wrapper.get('.match-dialog').element;
    dialog.showModal = vi.fn();
    await button(wrapper,'本局信息').trigger('click');
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(wrapper.findAll('.ban-members strong').map(el => el.text())).toEqual(['组0','组1','组2','组3','组4']);
  });
  it('对局快捷键只在当前面板响应，撤销重做恢复资金与记录', async () => {
    const wrapper = await setup();
    const press = async (key,ctrlKey=false) => { window.dispatchEvent(new KeyboardEvent('keydown',{key,ctrlKey})); await nextTick(); };
    await press('l'); await press('d');
    expect(wrapper.get('.freeze-button').attributes('aria-pressed')).toBe('false');
    await press('z',true); expect(wrapper.get('.funds strong').text()).toBe('4');
    expect(wrapper.get('.freeze-button').attributes('aria-pressed')).toBe('true');
    await press('y',true); expect(wrapper.get('.funds strong').text()).toBe('3');
    await wrapper.setProps({active:false}); await press('d');
    expect(wrapper.get('.funds strong').text()).toBe('3');
  });

  it("装备独立于干员栏，购买扣款入包，冻结保留装备、空位跨回合补齐", async () => {
    const wrapper = await setup();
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
    const wrapper = await setup();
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
    const wrapper = await setup();
    await wrapper.findAll(".operator-card")[0].trigger("click");
    await wrapper.findAll(".operator-card")[1].trigger("click");
    expect(
      wrapper.find(".equipment-card").attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.find(".equipment-card").text()).toContain("还差 1 资金");
    expect(wrapper.find(".equipment-inventory").text()).toBe("");
  });
  it("研究侧栏保留策略轴和听牌概率入口，不再包含盟约页", async () => {
    const wrapper = await setup();
    expect(wrapper.find("#research-tab-history").exists()).toBe(true);
    expect(wrapper.find("#research-tab-teammates").exists()).toBe(false);
    expect(wrapper.find("#research-tab-probability").exists()).toBe(true);
    expect(wrapper.find("#research-tab-effects").exists()).toBe(false);
    expect(wrapper.find("#research-tab-opening").exists()).toBe(false);
    expect(wrapper.find("#research-tab-archives").exists()).toBe(true);
  });
  it("晋升保留站位，选择免费奖励后关闭奖励弹窗", async () => {
    const wrapper = await setup();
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
    const wrapper = await setup();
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
    const wrapper = await setup();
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
    const wrapper = await setup();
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
    const wrapper = await setup();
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
    const wrapper = await setup();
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

  it("已占用格不覆盖干员，战场由开局固定", async () => {
    const wrapper = await setup();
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
    expect(wrapper.find(".board-heading").text()).toContain("战场 #02");
    expect(wrapper.find('[aria-label="选择战场"]').exists()).toBe(false);
  });

  it("出售更新资金和反馈，队友占池与概率位于独立侧栏", async () => {
    const wrapper = await setup();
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

  it("假设 Ban 必须保住指定干员但允许 Ban 其部分核心盟约，不修改正在模拟的商店", async () => {
    const wrapper = mountResearch();
    await wrapper.setProps({
      operators: { A: { tier: "Ⅰ", covenants: ["core0", "core1"] }, B: { tier: "Ⅰ", covenants: ["core2"] } },
      covenants: Object.fromEntries(["core", "additional"].flatMap(group =>
        Array.from({ length: 6 }, (_, i) => [group + i, { group }]),
      )),
    });
    await startWithoutBan(wrapper);
    const initialShop = wrapper.find(".shop").text();
    await wrapper.find("#research-tab-probability").trigger("click");
    const labels = () => wrapper.findAll("#research-pane-probability label");
    await labels().find(label => label.text() === "假设 Ban").find("input").setValue(true);
    await wrapper.find(".ban-requirements input[type=search]").setValue("A");
    await wrapper.find(".required-operators label input").setValue(true);
    await labels().find(label => label.text() === "core1").find("input").setValue(true);
    await button(wrapper, "随机假设 Ban").trigger("click");
    const panel = wrapper.find("#research-pane-probability");
    expect(panel.text()).toContain("假设 Ban：core0、core2、core3、core4、core5");
    expect(wrapper.findAll(".target-matches button").map(item => item.text())).toEqual(["A"]);
    expect(wrapper.find(".shop").text()).toBe(initialShop);
    await labels().find(label => label.text() === "core0").find("input").setValue(true);
    await button(wrapper, "随机假设 Ban").trigger("click");
    expect(panel.find(".ban-note").text()).toContain("没有满足必保条件");
    await labels().find(label => label.text() === "假设 Ban").find("input").setValue(false);
    expect(panel.text()).toContain("实际 Ban：无");
    expect(wrapper.findAll(".target-matches button").map(item => item.text())).toEqual(["A", "B"]);
  });

  it("存档保留各阶 D 数、所见张数和队友占池配置，按回合带入概率", async () => {
    const wrapper = await setup();
    await wrapper.find("#extra-income").setValue(10);
    await wrapper.find(".income-form").trigger("submit");
    await wrapper.find(".refresh-button").trigger("click");
    await wrapper.find(".refresh-button").trigger("click");
    await wrapper.find(".upgrade-button").trigger("click");
    vi.mocked(Math.random).mockReturnValue(0.99);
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
    const reopened = mountResearch();
    const selects = () => reopened.findAll(".timeline-controls select");
    await selects()[0].setValue(0);
    await selects()[1].setValue(1);
    const row = (index) => reopened.findAll('.timeline-stats[aria-label="按商店阶数统计"] tbody tr')[index].findAll("td").map(td => td.text());
    expect(row(0)).toEqual(["2（0）", "1", "9"]);
    expect(row(1)).toEqual(["1（0）", "0", "4"]);
    expect(reopened.findAll('[aria-label="按干员阶数统计"] td').map(td => td.text())).toEqual(["9", "4", "0", "0", "0", "0"]);
    await reopened.find(".history summary").trigger("click");
    expect(reopened.find(".history details").element.open).toBe(false);
    expect(row(0)).toEqual(["2（0）", "1", "9"]);
    expect(reopened.findAll(".history summary").map(summary => summary.text())).toEqual([expect.stringContaining("第 1 回合")]);
    await reopened.findAll('#research-pane-history > button')[0].trigger("click");
    await reopened.findAll(".target-matches button")[0].trigger("click");
    expect(reopened.find(".odds-results h4").text()).toBe("3 刷累计购入");
    expect(reopened.find('[aria-label="A 队友占池"]').element.value).toBe("2");
    expect(reopened.find(".odds-results").text()).toContain("模拟估算");
  });

  it("开局先随机 Ban、再随机地图和自选，确认后才生成第一回合商店", async () => {
    const wrapper = mountResearch();
    await wrapper.setProps({
      selfCandidates: [
        ...["新A", "新B", "新C"].map(name => ({ name, tier: "Ⅴ", covenants: ["独行"] })),
        { name: "禁用D", tier: "Ⅵ", covenants: ["core0"] },
      ],
      covenants: Object.fromEntries([
        ...["core", "additional"].flatMap(group => Array.from({ length: 5 }, (_, i) => [group + i, { group }])),
        ...["绝技", "投资人", "独行", "协防干员"].map(name => [name, { group: "additional" }]),
      ]),
    });
    expect(wrapper.find(".shop").exists()).toBe(false);
    expect(wrapper.find(".next-round").exists()).toBe(false);
    expect(wrapper.findAll('.ban-summary img')).toHaveLength(10);
    expect(wrapper.findAll('.opening-flow details[open]')).toHaveLength(0);
    const preview = wrapper.get('.ban-summary').text();
    await button(wrapper, "确认 Ban").trigger("click");
    expect(wrapper.find(".opening-flow details").text()).toContain("禁用D");
    expect(wrapper.find(".opening-map").text()).toBe("战场 #02");
    expect(wrapper.get('.ban-summary').text()).toBe(preview);
    expect(wrapper.find('.opening-flow details[open]').exists()).toBe(false);
    expect(wrapper.get('.opening-flow').text()).not.toContain('可用干员');
    await button(wrapper, "确认战场").trigger("click");
    expect(wrapper.find(".opening-flow").text()).toContain("确认自选干员");
    const self = wrapper.findAll(".opening-flow fieldset input");
    expect(self[3].element.disabled).toBe(true);
    await self[0].setValue(true);
    await self[1].setValue(true);
    expect(self[2].element.disabled).toBe(false);
    expect(wrapper.find(".shop").exists()).toBe(false);
    await button(wrapper, "进入第 1 回合").trigger("click");
    expect(wrapper.find(".shop").exists()).toBe(true);
    await wrapper.setProps({ selfCandidates: [] });
    await button(wrapper, "保存策略轴").trigger("click");
    const saved = JSON.parse(localStorage.getItem("arknights_research_archives_guicheng"))[0];
    expect(saved.bans).toHaveLength(10);
    expect(saved.bans).not.toContain("独行");
    expect(saved.fieldId).toBe("02");
    expect(Object.keys(saved.operators)).toEqual(["A", "B", "新A", "新B"]);
    expect(saved.entries).toHaveLength(1);
    const restored = mountResearch();
    await restored.get('#research-tab-archives').trigger('click');
    await button(restored, '继续对局').trigger('click');
    await button(restored, '保存策略轴').trigger('click');
    expect(JSON.parse(localStorage.getItem('arknights_research_archives_guicheng'))[0].operators).toEqual(saved.operators);
    const reopened = mountResearch();
    await reopened.find(".timeline-controls select").setValue(0);
    await button(reopened, "按此策略轴计算听牌").trigger("click");
    expect(reopened.find("#research-pane-probability").text()).toContain("实际 Ban：core0、core1");
  });

  it("重开可取消或先保存，存档管理可重命名、查看并确认删除", async () => {
    const wrapper = await setup();
    await wrapper.find(".refresh-button").trigger("click");
    await button(wrapper, "重新开局").trigger("click");
    await button(wrapper, "取消").trigger("click");
    expect(wrapper.find(".funds strong").text()).toBe("3");
    await button(wrapper, "重新开局").trigger("click");
    await button(wrapper, "保存后重开").trigger("click");
    expect(wrapper.find(".shop").exists()).toBe(false);
    await startWithoutBan(wrapper);
    expect(wrapper.find(".funds strong").text()).toBe("4");
    await wrapper.find("#research-tab-archives").trigger("click");
    await button(wrapper, "重命名").trigger("click");
    expect(wrapper.find('.archive-list strong').exists()).toBe(false);
    await wrapper.find('[aria-label="存档名称"]').setValue("第一次 D");
    await wrapper.find(".archive-list form").trigger("submit");
    expect(wrapper.find(".archive-list strong").text()).toBe("第一次 D");
    await button(wrapper, "打开复盘").trigger("click");
    expect(wrapper.find(".history summary").text()).toContain("2 条操作");
    expect(wrapper.find(".funds strong").text()).toBe("4");
    await wrapper.find("#research-tab-archives").trigger("click");
    await button(wrapper, "删除").trigger("click");
    await button(wrapper, "确认删除").trigger("click");
    expect(wrapper.find("#research-pane-archives").text()).toContain("还没有存档");
    expect(JSON.parse(localStorage.getItem("arknights_research_archives_guicheng"))).toEqual([]);
  });

  it("装备包可选干员穿戴且不可卸下，地图上的出售角标不会触发拖动", async () => {
    const wrapper = await setup();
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
    expect(wrapper.find('[aria-label="卸下 盾牌"]').exists()).toBe(false);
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
    const wrapper = await setup();
    await wrapper.find("#research-tab-settlement").trigger("click");
    await wrapper.find('[aria-label="远见层数"]').setValue(20);
    expect(wrapper.find(".funds strong").text()).toBe("8");
    await wrapper.find('[aria-label="投资人层数"]').setValue(100);
    expect(wrapper.findAll(".control-item img")).toHaveLength(4);
    expect(wrapper.get('.control-grid').text()).not.toMatch(/已激活|未激活/);
    await wrapper.findAll(".view-btn")[1].trigger("click");
    expect(wrapper.findAll(".control-item img")).toHaveLength(0);
    expect(wrapper.find(".control-grid").text()).toContain("奇迹");
    await wrapper.find('[aria-label="炎层数"]').setValue(8);
    expect(wrapper.find('[aria-label="远见层数"]').element.value).toBe("20");
  });

  it("同回合连续招募合计花费，刷新和新商店只占一行", async () => {
    const wrapper = await setup();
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
    const wrapper = mountResearch();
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
    await startWithoutBan(wrapper);
    await wrapper.find("#research-tab-settlement").trigger("click");
    const card = (name) =>
      wrapper.get(`[aria-label="${name}层数"]`).element.closest("label")
        .textContent;
    await wrapper.get('[aria-label="奇迹层数"]').setValue(1);
    expect(card("奇迹")).toContain("18.25%");
    await wrapper.get('[aria-label="投资人层数"]').setValue(100);
    expect(card("投资人")).toContain("×3");
    await wrapper.find(".operator-card").trigger("click");
    for (const name of ["远见", "奇迹", "投资人"])
      expect(wrapper.get(`[aria-label="${name}层数"]`).element.closest("label").classList.contains("active")).toBe(true);
    expect(wrapper.get('[aria-label="炎层数"]').element.closest("label").classList.contains("active")).toBe(false);
    await wrapper.find(".unit-select").trigger("click");
    await wrapper.get('[data-cell="1,0"]').trigger("click");
    expect(wrapper.get('[aria-label="炎层数"]').element.closest("label").classList.contains("active")).toBe(true);
    await wrapper.get(".next-round").trigger("click");
    await wrapper.get("#research-tab-history").trigger("click");
    const rows = wrapper
      .findAll(".history details")
      .at(-1)
      .findAll("li")
      .map((row) => row.text());
    expect(rows).toEqual([
      "自然收入 +5",
      "资金重置为 5 · 商店已自动刷新",
      expect.stringMatching(/^商店：/),
    ]);
  });
  it("调整站位只在回合结束时记录一次最终格位与朝向", async () => {
    const wrapper = await setup();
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
    expect(wrapper.findAll(".history summary").map((title) => title.text().split(" · ")[0])).toEqual(
      ["第 1 回合", "第 2 回合"],
    );
    expect(wrapper.findAll(".history details").every(d => d.element.open)).toBe(true);
    expect(wrapper.get(".history").text()).not.toMatch(/整备区 无|装备包 无/);
    expect(snapshots[0].text()).toContain("A（5,3 ↑）");
  });

  it('恢复冻结商店、回合与资金，继续操作不修改原档', async () => {
    const first = await setup();
    await first.get('.next-round').trigger('click');
    await first.get('.refresh-button').trigger('click');
    await first.get('.freeze-button').trigger('click');
    await button(first,'保存策略轴').trigger('click');
    const reopened = mountResearch();
    await reopened.get('#research-tab-archives').trigger('click');
    await button(reopened,'继续对局').trigger('click');
    expect(reopened.get('.funds strong').text()).toBe(first.get('.funds strong').text());
    expect(reopened.get('.freeze-button').attributes('aria-pressed')).toBe('true');
    expect(reopened.get('.history').text()).toContain('结算前');
    expect(reopened.get('.history').text()).toContain('第 2 回合');
    await reopened.get('.next-round').trigger('click');
    expect(reopened.get('.history').text()).toContain('第 3 回合');
    await reopened.get('.timeline-controls select').setValue(0);
    expect(reopened.get('.history').text()).not.toContain('第 3 回合');
  });
  it('只分享截止回合的展示数据', async () => {
    const wrapper=await setup();
    await wrapper.get('.next-round').trigger('click');
    await wrapper.findAll('.timeline-controls select')[1].setValue(1);
    await button(wrapper,'复制复盘链接').trigger('click');
    const code=wrapper.get('[aria-label="复盘链接"]').element.value.split('#strategy1=')[1];
    const report=decodeReport(code);
    expect(report.rounds).toHaveLength(1);
    expect(report.rounds[0].lines.join('')).toContain('结算前');
    expect(Object.keys(report).sort()).toEqual(['info','rounds','title']);
    expect(()=>decodeReport(code.slice(0,-6))).toThrow();
  });
});

it.each(['guicheng', 'guicheng-12-02'])('规程版本 %s 的五阶、六阶各能选六名', async versionId => {
  const wrapper=mountResearch();
  await wrapper.setProps({versionId,selfCandidates:['Ⅴ','Ⅵ'].flatMap(tier => Array.from({length:7},(_,i)=>({name:tier+i,tier,covenants:['独行']})))});
  await button(wrapper,'跳过 Ban').trigger('click');
  await button(wrapper,'确认战场').trigger('click');
  const boxes=wrapper.findAll('.opening-flow fieldset input');
  for(const offset of [0,7]) {
    for(const box of boxes.slice(offset,offset+6)) await box.setValue(true);
    expect(boxes[offset+6].element.disabled).toBe(true);
  }
  expect(wrapper.get('.opening-flow legend').text()).toContain('12/12');
});

it('结算按激活、有干员、无人排序，阵营和盟约在同一行列', async () => {
  const wrapper = mountResearch();
  await wrapper.setProps({
    operators: { A: { tier:'Ⅰ', covenants:['炎','奇迹'] } },
    covenants: { 远见:{group:'additional',activateCount:2}, 炎:{group:'core',activateCount:2}, 奇迹:{group:'additional',activateCount:1} },
  });
  await startWithoutBan(wrapper);
  await wrapper.get('.operator-card').trigger('click');
  await wrapper.get('.unit-select').trigger('click');
  await wrapper.get('[data-cell="1,0"]').trigger('click');
  await wrapper.get('#research-tab-settlement').trigger('click');
  expect(wrapper.findAll('.control-grid input').map(node=>node.attributes('aria-label'))).toEqual(['奇迹层数','炎层数','远见层数']);
});
it('按名称筛选后只删除匹配的存档', async () => {
  const wrapper = await setup();
  await button(wrapper,'保存策略轴').trigger('click');
  await wrapper.get('#research-tab-archives').trigger('click');
  await button(wrapper,'重命名').trigger('click');
  await wrapper.get('[aria-label="存档名称"]').setValue('练习');
  await wrapper.get('.archive-list form').trigger('submit');
  await button(wrapper,'保存当前对局').trigger('click');
  await wrapper.get('.archive-query').setValue('练习');
  expect(wrapper.findAll('.archive-list li')).toHaveLength(1);
  await button(wrapper,'删除').trigger('click');
  await button(wrapper,'确认删除').trigger('click');
  await wrapper.get('.archive-query').setValue('');
  expect(wrapper.findAll('.archive-list li')).toHaveLength(1);
  expect(wrapper.get('.archive-list').text()).not.toContain('练习');
});

it('限制过大的听牌次数、资金调整和层数', async () => {
  const wrapper = await setup();
  await wrapper.get('#extra-income').setValue('-1e80');
  expect(wrapper.get('#extra-income').element.value).toBe('-9999');
  await wrapper.get('#research-tab-settlement').trigger('click');
  await wrapper.get('[aria-label="远见层数"]').setValue('1e80');
  expect(wrapper.get('[aria-label="远见层数"]').element.value).toBe('9999');
  await wrapper.get('#research-tab-probability').trigger('click');
  await wrapper.get('[aria-label="D 几次"]').setValue('1e80');
  expect(wrapper.get('[aria-label="D 几次"]').element.value).toBe('100');
});
