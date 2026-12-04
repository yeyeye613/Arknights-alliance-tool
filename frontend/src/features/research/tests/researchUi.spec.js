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
    await wrapper.find(".upgrade-button").trigger("click");
    vi.mocked(Math.random).mockReturnValue(0.99);
    await wrapper.find(".freeze-button").trigger("click");
    await wrapper.find(".next-round").trigger("click");
    expect(wrapper.find(".equipment-card").text()).toContain("盾牌");
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.find(".equipment-card").text()).toContain("重锤");
    expect(wrapper.find(".equipment-inventory").text()).toContain("盾牌 ×1");
  });

  it("升至五、六级有六个干员栏及独立装备栏，奇迹仍保底最右干员", async () => {
    const wrapper = setup();
    await wrapper.find("#extra-income").setValue(100);
    await wrapper.find(".income-form").trigger("submit");
    for (const count of [4, 4, 5, 6, 6]) {
      await wrapper.find(".upgrade-button").trigger("click");
      expect(wrapper.findAll(".operator-card")).toHaveLength(count);
      expect(wrapper.findAll(".equipment-card")).toHaveLength(1);
    }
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
  it("研究侧栏保留策略轴、队友和概率入口，不再包含盟约页", () => {
    const wrapper = setup();
    expect(wrapper.find("#research-tab-history").exists()).toBe(true);
    expect(wrapper.find("#research-tab-teammates").exists()).toBe(true);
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
    await wrapper.find('[aria-label="奇迹层数"]').setValue(99);
    await wrapper.find(".refresh-button").trigger("click");
    expect(wrapper.findAll(".operator-card").at(-1).text()).toContain("A");
    await wrapper.find("#extra-income").setValue(2);
    await wrapper.find(".income-form").trigger("submit");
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
    await wrapper.find("#research-tab-teammates").trigger("click");
    await wrapper.find(".teammate-form input").setValue(2);
    await wrapper.find(".teammate-form").trigger("submit");
    expect(wrapper.find(".teammate-list").text()).toContain("×2");
    await wrapper.find("#research-tab-probability").trigger("click");
    await wrapper.find(".target-select select").setValue("B");
    expect(wrapper.find(".probability strong").text()).toBe("0%");
  });
});
