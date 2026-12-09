import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import App from "@/app/App.vue";

describe("App 冒烟测试", () => {
  it("渲染标题与版本切换按钮，并能切换版本", async () => {
    const wrapper = mount(App, { attachTo: document.body });
    expect(wrapper.text()).toContain("卫戍协议练功房");
    // 三个赛季、四个版本：按钮用短名，完整名称显示在副标题里
    const buttons = wrapper.findAll(".version-btn");
    expect(buttons.map((btn) => btn.text())).toEqual(["盟约 上", "盟约 下", "规程·11.08", "规程·12.02NEW"]);
    expect(wrapper.find(".app-subtitle").text()).toContain("卫戍协议·规程（12.02 更新后）");
    expect(wrapper.find(".version-btn.active").text()).toContain("12.02");

    await buttons.find((btn) => btn.text() === "盟约 下").trigger("click");
    expect(wrapper.find(".app-subtitle").text()).toContain("卫戍协议：盟约 下半");

    const guichengBtn = buttons.find((btn) => btn.text().includes("12.02"));
    await guichengBtn.trigger("click");

    expect(wrapper.find(".version-btn.active").text()).toContain("规程");
    // 12.02 更新后干员池 144 人
    const names = wrapper.findAll(".op-unit .name-label").map((n) => n.text());
    expect(names.length).toBe(144);
    expect(names).toContain("拜松");
    expect(names).toContain("镜匠");
    expect(wrapper.findAll(".tab-item").some((tab) => tab.text() === "对局模拟")).toBe(true);

    // 选中干员后盟约栏按规程数据渲染
    await wrapper.find(".search-input").setValue("拜松");
    await wrapper.find(".pool-grid .op-unit").trigger("click");

    const covNames = wrapper.findAll(".cov-item").map((item) => item.text());
    expect(covNames.join(" ")).toContain("炎");
    wrapper.unmount();
  });
});
