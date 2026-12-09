<template>
  <div class="saved-team-item">
    <div class="team-preview">
      <span class="team-name">{{ team.name }}</span>
      <small v-if="team.updateTime || team.createTime"
        >更新于 {{ team.updateTime || team.createTime }}</small
      >
      <div class="team-avatars">
        <img
          v-for="(op, index) in previewOperators"
          :key="index"
          :src="getAvatarUrl(op.name)"
          class="preview-avatar"
        />
        <span v-if="team.team.length > 9">+{{ team.team.length - 9 }}</span>
      </div>
    </div>
    <div class="team-actions">
      <button
        type="button"
        class="action-btn load-btn"
        title="加载编队"
        @click="emit('load')"
      >
        载入编辑
      </button>
      <button
        type="button"
        class="action-btn share-small-btn"
        title="分享编队"
        @click="emit('share')"
      >
        分享
      </button>
      <button type="button" class="action-btn more-btn" :popovertarget="menuId"
        aria-label="更多编队操作" @click="positionMenu">⋯</button>
      <div ref="menu" :id="menuId" popover="auto" class="action-menu" @click="menu.hidePopover?.()">
        <button
          type="button"
          class="action-btn edit-btn"
          title="重命名"
          @click="emit('edit')"
        >
          重命名
        </button>
        <button
          type="button"
          class="action-btn move-btn"
          title="移动到合集"
          @click="emit('move')"
        >
          移动
        </button>
        <button
          type="button"
          class="action-btn delete-btn"
          title="删除"
          @click="emit('remove')"
        >
          删除
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
  import { computed, ref, useId } from "vue";

  import { getAvatarUrl } from "@/shared/lib/assets.js";

  /**
   * 已保存编队的一条记录：名字 + 前 9 个头像 + 操作按钮。
   *
   * 合集内与「未归类」两处的条目原本是两段重复模板，只差回调参数；
   * 这里统一成组件，索引由父级在事件里绑定，组件本身不关心原始下标。
   */
  const props = defineProps({
    /** 已保存编队：{ name, team: [{ id, avatar }], version? } */
    team: { type: Object, required: true },
  });

  const emit = defineEmits(["load", "share", "edit", "move", "remove"]);

  const menuId = useId();
  const menu = ref(null);
  function positionMenu(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const style = menu.value.style;
    style.right = Math.max(4, document.documentElement.clientWidth - rect.right) + "px";
    const above = window.innerHeight - rect.bottom < 145;
    style.top = above ? "auto" : rect.bottom + 4 + "px";
    style.bottom = above ? window.innerHeight - rect.top + 4 + "px" : "auto";
  }
  const previewOperators = computed(() => (props.team.team || []).slice(0, 9));
</script>

<style scoped>
  /* .action-btn 基类与 SavedTeamsPanel 头部按钮各有一份：scoped 样式无法跨文件复用 */
  .action-btn {
    background: transparent;
    border: none;
    cursor: pointer;
    font-size: 16px;
    padding: 4px;
    border-radius: 4px;
    transition: 0.2s;
  }

  .share-small-btn {
    background: transparent;
    font-size: 14px;
    padding: 2px 6px;
  }

  .share-small-btn:hover {
    background: #4caf50;
    color: white;
  }

  .saved-team-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    background: #252525;
    border-radius: 4px;
    margin-bottom: 8px;
    transition: 0.2s;
  }

  .saved-team-item:hover {
    background: #2f2f2f;
  }

  .team-preview {
    flex-wrap: wrap;
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1;
  }

  .team-avatars {
    display: flex;
    align-items: center;
    gap: 2px;
    flex-wrap: wrap;
  }

  .preview-avatar {
    width: 28px;
    height: 28px;
    border-radius: 4px;
    background: #333;
    object-fit: cover;
  }

  .team-name {
    font-size: 13px;
    font-weight: 500;
  }

  .action-menu {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 4px;
    min-width: 6rem;
    background: #252525;
    color: #eee;
    border: 1px solid #555;
    border-radius: 6px;
    box-shadow: 0 4px 16px #0008;
  }
  .action-menu .action-btn { display: block; width: 100%; color: inherit; text-align: left; padding: 7px 12px; font-size: 14px; }
  .team-actions {
    display: flex;
    gap: 6px;
  }

  .load-btn:hover {
    background: #4caf50;
    color: white;
  }

  .edit-btn:hover {
    background: #ff9800;
    color: white;
  }

  .move-btn:hover {
    background: #2196f3;
    color: white;
  }

  .delete-btn:hover {
    background: #f44336;
    color: white;
  }

  @media (max-width: 768px) {
    .saved-team-item {
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 10px;
    }

    .team-preview {
      gap: 8px;
      flex-wrap: wrap;
    }

    .preview-avatar {
      width: 24px;
      height: 24px;
    }

    .team-actions {
      margin-left: auto;
    }
  }
</style>
