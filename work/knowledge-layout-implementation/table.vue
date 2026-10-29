<template>
  <div v-show="visible">

    <el-row class="list-toolbar knowledge-toolbar">
      <div class="knowledge-context">{{ contextPath }}</div>
      <div class="list-toolbar-buttons">
        <el-button @click="getDataList">刷新</el-button>
        <el-button v-auth="'knowledge_add'" :icon="FolderAdd" type="primary" @click="clickSave">
          新增知识点
        </el-button>
      </div>
    </el-row>
    <list-load-state
      v-if="tableError && state.dataList?.length"
      :error="tableError"
      stale
      @retry="getDataList" />
    <el-table
      class="list-page-table"
      border
      :cell-style="tableStyle.cellStyle"
      :header-cell-style="tableStyle.headerCellStyle"
      :data="state.dataList"
      v-loading="state.loading">
      <template #empty>
        <list-load-state
          :loading="state.loading"
          :error="tableError"
          :filtered="hasQueryFilters"
          @retry="getDataList"
          @reset="getDataList" />
      </template>
      <el-table-column min-width="180" label="知识点" prop="knowledgeName" show-overflow-tooltip />
      <el-table-column width="100" label="编码" prop="knowledgePointCode" show-overflow-tooltip />
      <el-table-column min-width="240" label="讲解文案" show-overflow-tooltip>
        <template #default="scope">
          <button
            type="button"
            :aria-label="`查看${scope.row.knowledgeName || '知识点'}的完整讲解`"
            v-if="scope.row.explanation"
            class="explanation-cell"
            @click="clickExplanation(scope.row)">
            {{ scope.row.explanation }}
          </button>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column
        width="100"
        label="难度"
        show-overflow-tooltip
        prop="knowledgePointDifficultyDesc" />
      <el-table-column
        align="right"
        width="80"
        label="排序值"
        prop="knowledgeSort"
        show-overflow-tooltip />
      <el-table-column align="center" fixed="right" width="150" :label="common.action">
        <template #default="{ row }">
          <el-button
            v-auth="'knowledge_edit'"
            :icon="EditPen"
            type="primary"
            text
            @click="clickUpdate(row)">
            {{ common.editBtn }}
          </el-button>
          <el-button
            v-auth="'knowledge_del'"
            :icon="Delete"
            type="primary"
            text
            @click="clickDelete(row.knowledgeId)"
            :disabled="deleting">
            {{ common.delBtn }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <pagination
      v-bind="state.pagination"
      @current-change="currentChange"
      @size-change="sizeChange" />
  </div>
  <form-dialog ref="formDialogRef" @refresh="getDataList" />
  <el-dialog
    class="app-detail-dialog"
    v-model="explanationVisible"
    :title="explanationTitle"
    width="600px">
    <div class="explanation-content">{{ currentExplanation }}</div>
  </el-dialog>
</template>

<script lang="ts" setup>
import { useConfirmedDelete } from "/@/hooks/confirmed-delete";
import { usePageOverlay } from "/@/hooks/page-activity";
import { Delete, EditPen, FolderAdd } from "@element-plus/icons-vue";
import { common, knowledgeType } from "/@/constant";
import { BasicTableProps, useTable } from "/@/hooks/table";
import { getKnowledgeInfoPage, removeKnowledgeInfo } from "/@/api/course/knowledge";
const { deleting, confirmDelete } = useConfirmedDelete();
const FormDialog = defineAsyncComponent(() => import("./form.vue"));

defineProps<{ contextPath?: string }>();
const visible = ref(false);
const formDialogRef = ref();
const state: BasicTableProps = reactive<BasicTableProps>({
  createdIsNeed: false,
  loading: false,
  dataList: [],
  queryForm: {
    knowledgeId: "",
  },
  hasActiveFilters: () => false,
  pageList: getKnowledgeInfoPage,
});
const {
  tableStyle,
  getDataList,
  currentChange,
  sizeChange,
  tableError,
  hasQueryFilters,
  invalidateQuery,
} = useTable(state);
const courseCode = ref();

// 讲解文案查看弹窗
const explanationVisible = ref(false);
usePageOverlay(explanationVisible);
const explanationTitle = ref("");
const currentExplanation = ref("");

// 点击查看讲解文案全文
function clickExplanation(row: any) {
  explanationTitle.value = row.knowledgeName ? `讲解文案 - ${row.knowledgeName}` : "讲解文案";
  currentExplanation.value = row.explanation;
  explanationVisible.value = true;
}

// 显示知识
function open(knowledgeId: string, activeCourseCode: string) {
  if (courseCode.value !== activeCourseCode || state.queryForm.knowledgeId !== knowledgeId) {
    invalidateQuery();
    if (state.pagination) state.pagination.current = 1;
    state.dataList = [];
    if (state.pagination) {
      state.pagination.total = 0;
    }
    explanationVisible.value = false;
    currentExplanation.value = "";
  }
  courseCode.value = activeCourseCode;
  visible.value = true;
  state.queryForm.knowledgeId = knowledgeId;
  getDataList();
}

// 关闭知识表格并重置状态
function close() {
  visible.value = false;
  invalidateQuery();
  explanationVisible.value = false;
  currentExplanation.value = "";
  courseCode.value = undefined;
  state.queryForm.knowledgeId = "";
  if (state.pagination) {
    state.pagination.current = 1;
    state.pagination.total = 0;
  }
  state.dataList = [];
}

// 点击新增
function clickSave() {
  const row = {
    parentId: state.queryForm.knowledgeId,
    knowledgeType: knowledgeType.knowledgePoint,
    list: state.dataList,
    courseCode: courseCode.value,
    isTable: true,
  };
  formDialogRef.value.openDialog("add", row);
}

// 点击更新
function clickUpdate(item: any) {
  const row = {
    id: item.knowledgeId,
    isTable: true,
  };
  formDialogRef.value.openDialog("edit", row);
}

// 点击删除
async function clickDelete(knowledgeId: string) {
  await confirmDelete(
    () => removeKnowledgeInfo(knowledgeId),
    () => {
      getDataList();
    }
  );
}

defineExpose({ open, close });
</script>

<style lang="scss" scoped>
.knowledge-toolbar {align-items:center;gap:12px;}
.knowledge-context {flex:1;min-width:0;overflow-wrap:anywhere;color:var(--el-text-color-secondary);font-size:13px;}

.explanation-cell {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--el-color-primary);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.explanation-content {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.8;
}
</style>
