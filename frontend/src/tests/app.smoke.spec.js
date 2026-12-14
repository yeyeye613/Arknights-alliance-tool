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
  it("重命名保留存档阵容，草稿可连续新建，载入编辑更新原队", async () => {
    const key = "arknights_saved_teams";
    const stored = { name: "旧队", version: "guicheng-12-02", createTime: "旧时间", team: [{name: "拜松", equipments: ["坚守盾牌"]}] };
    localStorage.setItem(key, JSON.stringify([stored]));
    const wrapper = mount(App);
    const click = async (scope, label) => scope.findAll("button").find(b => b.text() === label).trigger("click");
    const openLibrary = async () => wrapper.findAll(".side-bar .tab-item").find(t => t.text() === "我的编队").trigger("click");
    try {
      await wrapper.find(".pool-grid .op-unit").trigger("click");
      await click(wrapper, "保存编队");
      await wrapper.find("#teamName").setValue("首队");
      await click(wrapper.find(".modal-content"), "保存");
      await wrapper.findAll(".pool-grid .op-unit")[1].trigger("click");
      expect(wrapper.findAll(".team-grid .op-unit")).toHaveLength(2);
      await openLibrary();
      await click(wrapper, "重命名");
      await wrapper.find("#teamName").setValue("新名字");
      await click(wrapper.find(".modal-content"), "重命名");
      expect(JSON.parse(localStorage.getItem(key))[0]).toMatchObject({...stored, name: "新名字"});
      await click(wrapper, "载入编辑");
      await click(wrapper.find(".modal-content"), "保存后加载");
      await wrapper.find("#teamName").setValue("草稿");
      await click(wrapper.find(".modal-content"), "保存");
      expect(JSON.parse(localStorage.getItem(key)).map(item => item.name)).toEqual(["新名字", "首队", "草稿"]);
      expect(wrapper.find(".team-grid").text()).toContain("拜松");
      await wrapper.find(".pool-grid .op-unit").trigger("click");
      await click(wrapper, "保存修改");
      expect(JSON.parse(localStorage.getItem(key))[0].team).toHaveLength(2);
      await click(wrapper, "清空");
      await wrapper.find(".pool-grid .op-unit").trigger("click");
      await click(wrapper, "保存编队");
      await wrapper.find("#teamName").setValue("变体");
      await click(wrapper.find(".modal-content"), "保存");
      expect(JSON.parse(localStorage.getItem(key))).toHaveLength(4);
    } finally {
      wrapper.unmount();
      localStorage.removeItem(key);
    }
  });
});
