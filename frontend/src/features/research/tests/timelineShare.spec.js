import { it, expect, vi, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import TimelineReader from "../components/TimelineReader.vue";
import { encodeReport, decodeReport } from "../domain/reportCodec.js";
import { renderReport } from "../infrastructure/reportImage.js";
const report = {
  title: "测试策略轴",
  info: ["战场 #02"],
  rounds: [
    { round: 1, lines: [], actions: ["开局"] },
    { round: 2, lines: ["整备区 无"], actions: ["刷新"] },
  ],
};
afterEach(() => {
  vi.restoreAllMocks();
  history.replaceState(null, "", "/");
});
it("只读页切换回合并提示损坏链接", async () => {
  history.replaceState(
    null,
    "",
    "/?replay=1#strategy1=" + encodeReport(report),
  );
  const reader = mount(TimelineReader);
  expect(reader.text()).toContain("开局");
  await reader.findAll("button")[1].trigger("click");
  expect(reader.text()).toContain("整备区 无");
  await reader.get("select").setValue("0");
  expect(reader.text()).toContain("开局");
  history.replaceState(null, "", "/#strategy1=bad");
  await reader.trigger("hashchange");
  window.dispatchEvent(new Event("hashchange"));
  await reader.vm.$nextTick();
  expect(reader.get("[role=alert]").text()).toContain("链接无效");
  reader.unmount();
});
it("限制链接长度与数据结构", () => {
  expect(() => encodeReport({ ...report, title: "长".repeat(200000) })).toThrow(
    "过长",
  );
  expect(() => decodeReport(encodeReport({ ...report, rounds: [] }))).toThrow();
});
it("长图按高度分页并保留末条操作", async () => {
  const fillText = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    measureText: () => ({ width: 30 }),
    fillRect: vi.fn(),
    fillText,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    function (done, type) {
      expect(this.height).toBeLessThan(4096);
      done(new Blob([], { type }));
    },
  );
  const pages = await renderReport({
    ...report,
    rounds: [{ round: 1, lines: [], actions: Array(80).fill("刷新") }],
  });
  expect(pages).toHaveLength(2);
  expect(pages[0].type).toBe("image/png");
  expect(fillText.mock.calls.at(-1)[0]).toContain("80.  刷新");
});
