<template>
  <el-tabs v-model="activeName" @tab-change="tabChange">
    <el-tab-pane label="列表/更新" :name="knowledgeTabName">
      <el-row>
        <div class="mb8">
          <el-button
            v-auth="'knowledge_add'"
            :icon="FolderAdd"
            type="primary"
            @click="clickSave(undefined)">
            新增
          </el-button>
        </div>
      </el-row>
      <el-scrollbar max-height="700">
        <query-tree
          :key="courseCode"
          ref="knowledgeTreeRef"
          placeholder="请输入知识名称"
          is-expand-control
          :auto-load="false"
          :query="fetchKnowledgeTree"
          @node-click="nodeClick">
          <template #default="{ data }">
            <div v-if="data" class="knowledge-tree-node">
              <span class="name">{{ data.nodeName }}</span>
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
                            ? "更新章"
                            : data.knowledgeType === "node"
                              ? "更新节"
                              : "更新知识点"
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
      </el-scrollbar>
      <KnowledgeForm ref="knowledgeFormRef" @refresh="refreshKnowledgeTree" />
    </el-tab-pane>
    <el-tab-pane label="图谱视图" :name="graphTabName">
      <KnowledgeGraphOutline
        v-if="isGraph && courseCode"
        :key="courseCode"
        :course-code="courseCode" />
    </el-tab-pane>
  </el-tabs>
</template>

<script lang="ts" setup>
import { useConfirmedDelete } from "/@/hooks/confirmed-delete";
import { FolderAdd, MoreFilled } from "@element-plus/icons-vue";
import { knowledgeType } from "/@/constant";
import { getKnowledgeTree, removeKnowledgeInfo } from "/@/api/course/knowledge";

const { deleting, confirmDelete } = useConfirmedDelete();
const KnowledgeForm = defineAsyncComponent(() => import("./form.vue"));
// 图谱依赖 @antv/g6，仅切换到「图谱视图」时再加载
const KnowledgeGraphOutline = defineAsyncComponent(() => import("./knowledge-graph-outline.vue"));

const emit = defineEmits(["click-node", "click-tab"]);
const visible = ref(false);
const knowledgeTreeRef = ref();
const courseCode = ref();
const knowledgeTabName = ref("knowledge");
const graphTabName = ref("graph");
const activeName = ref(knowledgeTabName.value);
const knowledgeFormRef = ref();
const isGraph = ref(false);

// 打开对话框
async function openDialog(activeCourseCode: string) {
  visible.value = true;
  courseCode.value = activeCourseCode;
  await nextTick();
  tabChange(activeName.value);
}

// 切换tab
function tabChange(name: any) {
  switch (name) {
    case knowledgeTabName.value:
      knowledgeTreeRef.value?.getTree?.();
      isGraph.value = false;
      emit("click-tab", knowledgeTabName.value);
      break;
    case graphTabName.value:
      isGraph.value = true;
      emit("click-tab", graphTabName.value);
      break;
    default:
  }
}

// 获取知识树
function fetchKnowledgeTree() {
  return getKnowledgeTree(courseCode.value, false);
}

// 点击树节点
function nodeClick(item: any) {
  if (!Array.isArray(item.children) || item.children.length === 0) {
    emit("click-node", item.id);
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
      knowledgeTreeRef.value?.getTree?.();
    }
  );
}

// 表单保存后刷新树
function refreshKnowledgeTree() {
  knowledgeTreeRef.value?.getTree?.();
}

defineExpose({ openDialog });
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
:deep(.el-tabs__item) {
  font-size: 18px;
  font-weight: bold;
}
</style>
