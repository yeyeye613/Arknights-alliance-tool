import { afterEach, describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { getGameVersion } from "@/data/versions.js";
import { useGameVersion } from "@/features/game-version";
import { STRATEGY_EFFECTS } from "@/features/covenants";
import ActiveEffectsList from "@/features/formation/components/ActiveEffectsList.vue";
import TeamPanel from "@/features/formation/components/TeamPanel.vue";

const wrappers = [];
afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount());
  wrappers.length = 0;
  useGameVersion().setVersion("mengyue");
});

describe("已激活效果详情的策略切换", () => {
  it("各策略仅替换对应盟约的六人效果，切回默认后恢复", async () => {
    const covenants = getGameVersion("guicheng-12-02").covenants;
    const activeCovList = Object.values(covenants);
    const original = JSON.stringify(activeCovList);
    const wrapper = mount(ActiveEffectsList, {
      props: { activeCovList, versionId: "guicheng-12-02" },
    });
    wrappers.push(wrapper);
    await wrapper.find(".collapse-header").trigger("click");
    const defaultText = wrapper.find("ul").text();

    for (const strategy of STRATEGY_EFFECTS) {
      await wrapper.find("select").setValue(strategy.id);
      for (const covenant of activeCovList) {
        const row = wrapper
          .findAll("li")
          .find((li) =>
            li.find(".gold").text().includes(`【${covenant.name}】`),
          );
        for (const effect of covenant.effects) {
          const replaced =
            covenant.name === strategy.covenant &&
            effect.type === "在场效果" &&
            effect.condition?.includes("6名");
          expect(row.text()).toContain(
            replaced ? strategy.description : effect.description,
          );
        }
        if (covenant.name === strategy.covenant && strategy.extra) {
          expect(row.text()).toContain(strategy.extra.condition);
          expect(row.text()).toContain(strategy.extra.description);
        }
      }
    }

    await wrapper.find("select").setValue("");
    expect(wrapper.find("ul").text()).toBe(defaultText);
    expect(JSON.stringify(activeCovList)).toBe(original);
  });

  it("编队切换版本后隐藏策略入口，回到 12.02 时恢复默认效果", async () => {
    const { setVersion } = useGameVersion();
    setVersion("guicheng-12-02");
    const version = getGameVersion("guicheng-12-02");
    const team = Object.entries(version.operators)
      .filter(([, op]) => op.covenants.includes("谢拉格"))
      .slice(0, version.covenants["谢拉格"].activateCount)
      .map(([name]) => ({ name }));
    const wrapper = mount(TeamPanel, { props: { team, teamLimit: 12 } });
    wrappers.push(wrapper);
    await wrapper.find(".collapse-header").trigger("click");
    await wrapper.find('[aria-label="盟约效果策略"]').setValue("kjera");
    expect(wrapper.find(".active-effects-wrap").text()).toContain("不眠雪山");

    setVersion("guicheng");
    await nextTick();
    expect(wrapper.find('[aria-label="盟约效果策略"]').exists()).toBe(false);
    expect(wrapper.find(".active-effects-wrap").text()).not.toContain(
      "不眠雪山",
    );

    setVersion("guicheng-12-02");
    await nextTick();
    expect(wrapper.find('[aria-label="盟约效果策略"]').element.value).toBe("");
    expect(wrapper.find(".active-effects-wrap").text()).toContain(
      version.covenants["谢拉格"].effects[2].description,
    );
  });
});
