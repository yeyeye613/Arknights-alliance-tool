import { beforeEach, describe, expect, it, vi } from "vitest";

const { getVersionId, setVersionId } = vi.hoisted(() => ({
  getVersionId: vi.fn(),
  setVersionId: vi.fn(),
}));

vi.mock("@/infrastructure/storage/preferencesRepository", () => ({
  getVersionId,
  setVersionId,
}));

describe("启动版本", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it.each([null, "unknown-version"])(
    "版本偏好为 %s 时默认进入 12.02",
    async (stored) => {
      getVersionId.mockReturnValue(stored);
      const { useGameVersion } =
        await import("@/features/game-version/composables/useGameVersion.js");
      expect(useGameVersion().currentVersionId.value).toBe("guicheng-12-02");
    },
  );

  it("恢复有效的版本偏好，手动切换仍持久化", async () => {
    getVersionId.mockReturnValue("guicheng");
    const { useGameVersion } =
      await import("@/features/game-version/composables/useGameVersion.js");
    const { currentVersionId, setVersion } = useGameVersion();
    expect(currentVersionId.value).toBe("guicheng");
    expect(setVersion("guicheng-12-02")).toBe(true);
    expect(setVersionId).toHaveBeenCalledWith("guicheng-12-02");
  });
});
