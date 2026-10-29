<template>
  <div class="knowledge-directory-content">
    <div class="directory-tree">
      <div class="directory-search-label">章节搜索</div>
      <query-tree
        :key="courseCode"
        ref="knowledgeTreeRef"
        placeholder="搜索当前课程章、节"
        is-expand-control
        :auto-load="false"
        :query="fetchKnowledgeTree"
        @node-click="nodeClick">
        <template #default="{ data }">
          <div v-if="data" class="knowledge-tree-node">
            <span class="name" :title="data.nodeName">{{ data.nodeName }}</span>
            <div class="right">
              <span class="type">{{ data.knowledgeTypeDesc }}</span>
              <el-dropdown class="menu" :show-timeout="70" :hide-timeout="50">
                <button
                  type="button"
                  class="knowledge-actions"
                  :aria-label="`${data.nodeName}的操作`"
                  v-auths="
                    data.knowledgeType === 'chapter'
                      ? ['knowledge_add', 'knowledge_edit', 'knowledge_del']
                      : ['knowledge_edit', 'knowledge_del']
                  "
                  @click.stop
                  @keydown.enter.stop
                  @keydown.space.stop>
                  <el-icon size="20"><MoreFilled /></el-icon>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item
                      v-if="data.knowledgeType === 'chapter'"
                      v-auth="'knowledge_add'"
                      @click="clickSave(data)"
                      >新增节</el-dropdown-item
                    >
                    <el-dropdown-item
                      v-if="['chapter', 'node', 'knowledge_point'].includes(data.knowledgeType)"
                      v-auth="'knowledge_edit'"
                      @click="clickUpdate(data)">
                      {{
                        data.knowledgeType === "chapter"
                          ? "编辑章"
                          : data.knowledgeType === "node"
                            ? "编辑节"
                            : "编辑知识点"
                      }}
                    </el-dropdown-item>
                    <el-dropdown-item
                      v-if="['chapter', 'node', 'knowledge_point'].includes(data.knowledgeType)"
                      v-auth="'knowledge_del'"
                      @click="clickDelete(data.id)"
                      :disabled="deleting">
                      {{
                        data.knowledgeType === "chapter"
                          ? "删除章"
                          : data.knowledgeType === "node"
                            ? "删除节"
                            : "删除知识点"
                      }}
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </div>
        </template>
      </query-tree>
    </div>
    <KnowledgeForm ref="knowledgeFormRef" @refresh="refreshKnowledgeTree" />
  </div>
</template>

<script lang="ts" setup>
import { useConfirmedDelete } from "/@/hooks/confirmed-delete";
import { MoreFilled } from "@element-plus/icons-vue";
import { knowledgeType } from "/@/constant";
import { getKnowledgeTree, removeKnowledgeInfo } from "/@/api/course/knowledge";

const { deleting, confirmDelete } = useConfirmedDelete();
const KnowledgeForm = defineAsyncComponent(() => import("./form.vue"));
const emit = defineEmits(["click-node", "tree-ready"]);
const knowledgeTreeRef = ref();
const courseCode = ref();
const knowledgeFormRef = ref();
let openSequence = 0;
const navigation = new Map<string, any>();
async function openDialog(code: string) {
  if (courseCode.value && knowledgeTreeRef.value?.isReady()) {
    navigation.set(courseCode.value, knowledgeTreeRef.value.getNavigationState());
  }
  const seq = ++openSequence;
  courseCode.value = code;
  await nextTick();
  const ready = await knowledgeTreeRef.value?.getTree?.();
  if (seq !== openSequence) {
    return;
  }
  const saved = navigation.get(code);
  if (ready && saved) {
    await knowledgeTreeRef.value.restoreNavigationState(saved);
  }
  if (seq === openSequence && (ready || !knowledgeTreeRef.value?.getList()?.length)) {
    emit("tree-ready", code, knowledgeTreeRef.value.getList());
  }
}
// 获取知识树
function fetchKnowledgeTree() {
  return getKnowledgeTree(courseCode.value, false);
}

// 点击树节点
function nodeClick(item: any) {
  if (!Array.isArray(item.children) || item.children.length === 0) {
    const findPath = (items: any[], path: string[] = []): string[] | undefined => {
      for (const candidate of items) {
        const next = [...path, candidate.nodeName];
        if (String(candidate.id) === String(item.id)) {
          return next;
        }
        const found = findPath(candidate.children || [], next);
        if (found) {
          return found;
        }
      }
    };
    emit("click-node", item.id, findPath(knowledgeTreeRef.value.getList()) || [item.nodeName]);
  }
}

// 点击新增
function clickSave(item: any) {
  // 章
  const row = {
    parentId: "0",
    knowledgeType: knowledgeType.chapter,
    courseCode: courseCode.value,
    list: knowledgeTreeRef.value.getList(),
  };
  // 节
  if (item) {
    row.parentId = item.id;
    row.knowledgeType = knowledgeType.node;
  }
  knowledgeFormRef.value.openDialog("add", row);
}

// 点击更新
function clickUpdate(row: any) {
  row.list = knowledgeTreeRef.value.getList();
  knowledgeFormRef.value.openDialog("edit", row);
}

// 删除知识
async function clickDelete(knowledgeId: string) {
  await confirmDelete(
    () => removeKnowledgeInfo(knowledgeId),
    () => {
      openDialog(courseCode.value);
    }
  );
}

// 表单保存后刷新树
function refreshKnowledgeTree() {
  openDialog(courseCode.value);
}

defineExpose({ openDialog, addChapter: () => clickSave(undefined) });
</script>

<style lang="scss" scoped>
.knowledge-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--el-text-color-regular);
  cursor: pointer;
  &:hover {
    background: var(--el-fill-color-light);
  }
}
.knowledge-tree-node {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;

  .name {
    flex: 1;
    min-width: 0;
  }

  .right {
    width: 30%;
    display: flex;
    align-items: center;
    justify-content: center;
    column-gap: 10%;
    .type {
      flex-shrink: 0;
      font-size: 12px;
    }

    .menu {
      flex-shrink: 0;
      font-size: 12px;
    }
  }
}
.directory-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.directory-heading :deep(.mb8) {
  margin-bottom: 0 !important;
}
.directory-search-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-bottom: 6px;
}
.directory-tree :deep(.head-container-header) {
  flex-direction: column;
  align-items: stretch;
}
.directory-tree :deep(.head-container-header-input) {
  flex: initial;
}
.directory-tree :deep(.el-tree-node__content) {
  min-height: 36px;
  height: auto;
}
.knowledge-tree-node .name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.knowledge-tree-node .right {
  width: auto;
  gap: 6px;
}
</style>
