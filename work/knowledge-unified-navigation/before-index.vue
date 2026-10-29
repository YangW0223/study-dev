<template>
  <div
    ref="layoutRef"
    class="layout-padding course-management"
    @keydown.esc="directoryOpen = false">
    <div class="knowledge-page layout-padding-view">
      <header class="knowledge-header">
        <h1 class="list-page-header">知识管理</h1>
        <el-popover
          v-if="!showCourses || !courses.length"
          v-model:visible="coursesOpen"
          placement="bottom-start"
          :width="280"
          trigger="click">
          <template #reference
            ><el-button :loading="courseLoading"
              >{{ activeCourse?.courseName || "选择课程" }} ▾</el-button
            ></template
          >
          <div class="course-popover">
            <CourseList v-bind="courseProps" v-on="courseEvents" />
            <el-button v-if="canPin" class="pin-button" @click="togglePin">{{
              pinned ? "取消固定课程列表" : "固定课程列表"
            }}</el-button>
          </div>
        </el-popover>
        <div class="knowledge-views">
          <el-radio-group v-model="view" aria-label="知识管理视图"
            ><el-radio-button value="knowledge">知识维护</el-radio-button
            ><el-radio-button value="graph">图谱视图</el-radio-button></el-radio-group
          >
        </div>
      </header>
      <list-load-state
        v-if="!courses.length"
        :loading="courseLoading"
        :error="coursesError"
        @retry="fetchCourses" />
      <div
        v-else
        class="knowledge-body"
        :class="{ 'has-courses': showCourses, 'is-narrow': narrow, 'is-graph': isGraph }"
        :style="{ '--directory-width': directoryWidth + 'px' }">
        <aside v-if="showCourses" class="pinned-courses">
          <CourseList v-bind="courseProps" v-on="courseEvents">
            <template #title-actions>
              <button
                type="button"
                class="course-collapse"
                aria-label="收起课程列表"
                title="收起课程列表"
                @click="togglePin">
                <el-icon><Fold /></el-icon>
              </button>
            </template>
          </CourseList>
        </aside>
        <button
          v-if="narrow && directoryOpen && !isGraph"
          type="button"
          class="directory-backdrop"
          aria-label="关闭章节目录"
          @click="directoryOpen = false" />
        <aside
          v-show="!isGraph && (!narrow || directoryOpen)"
          class="knowledge-directory"
          aria-label="章节目录">
          <el-button v-if="narrow" class="directory-close" @click="directoryOpen = false"
            >关闭目录</el-button
          >
          <KnowledgeTab ref="knowledgeTabRef" @click-node="clickNode" @tree-ready="treeReady" />
        </aside>
        <div
          v-if="!narrow && !isGraph"
          class="directory-resizer"
          role="separator"
          aria-label="调整知识目录宽度"
          aria-orientation="vertical"
          tabindex="0"
          :aria-valuenow="directoryWidth"
          :aria-valuemin="220"
          :aria-valuemax="320"
          @keydown.left.prevent="directoryWidth = Math.max(220, directoryWidth - 10)"
          @keydown.right.prevent="
            directoryWidth = Math.min(
              320,
              width - (showCourses ? 192 : 12) - 800,
              directoryWidth + 10
            )
          "
          @pointerdown="startResize" />
        <section v-show="!isGraph" class="knowledge-content">
          <el-button v-if="narrow" class="directory-toggle" @click="directoryOpen = true"
            >章节目录</el-button
          >
          <el-empty
            v-if="!hasKnowledgeSelection"
            description="请选择章节查看知识点"
            :image-size="64" />
          <KnowledgeTable ref="knowledgeTableRef" :context-path="contextPath" />
        </section>
        <section v-if="isGraph && activeCourseCode" class="knowledge-graph-panel">
          <KnowledgeGraphOutline :key="activeCourseCode" :course-code="activeCourseCode" />
        </section>
      </div>
    </div>
    <CourseForm ref="courseFormRef" @refresh="fetchCourses" />
  </div>
</template>
<script setup lang="ts">
import { Fold } from "@element-plus/icons-vue";
import { useConfirmedDelete } from "/@/hooks/confirmed-delete";
import type { TableLoadError } from "/@/hooks/table";
import { getRequestStatus } from "/@/utils/request-status";
import { usePageActivity, usePageOverlay } from "/@/hooks/page-activity";
import { useMessage } from "/@/hooks/message";
import { Local } from "/@/utils/storage";
import { getCourseSelect, removeCourseInfo } from "/@/api/course";
import KnowledgeTab from "./details/index.vue";
import KnowledgeTable from "./details/table.vue";
import CourseList from "./course-list.vue";
const CourseForm = defineAsyncComponent(() => import("./form.vue"));
const KnowledgeGraphOutline = defineAsyncComponent(
  () => import("./details/knowledge-graph-outline.vue")
);
const { deleting, confirmDelete } = useConfirmedDelete();
const courses = ref<any[]>([]);
const activeCourseCode = ref<string>();
const activeCourse = computed(() =>
  courses.value.find((c) => c.courseCode === activeCourseCode.value)
);
const courseFormRef = ref();
const courseLoading = ref(false);
const coursesError = ref<TableLoadError | null>(null);
const pageActive = usePageActivity();
let courseQuerySequence = 0;
let disposed = false;
const knowledgeTabRef = ref();
const knowledgeTableRef = ref();
const hasKnowledgeSelection = ref(false);
const view = ref("knowledge");
const isGraph = computed(() => view.value === "graph");
const coursesOpen = ref(false);
const directoryOpen = ref(false);
usePageOverlay(coursesOpen);
usePageOverlay(directoryOpen);
const layoutRef = ref<HTMLElement>();
const width = ref(0);
const narrow = computed(() => width.value < 1080);
const canPin = computed(() => width.value >= 1360);
const pinned = ref(false);
try {
  pinned.value = Local.get("knowledge:pin-courses") === true;
} catch {
  /* use default */
}
const showCourses = computed(() => pinned.value && canPin.value);
const directoryWidth = ref(240);
let observer: ResizeObserver | undefined;
let stopResize: (() => void) | undefined;
const selections = new Map<string, { id: string; path: string[] }>();
const selectedPath = ref<string[]>([]);
const contextPath = computed(() =>
  [activeCourse.value?.courseName, ...selectedPath.value].filter(Boolean).join(" / ")
);
const courseProps = computed(() => ({
  courses: courses.value,
  activeCourseCode: activeCourseCode.value,
  courseLoading: courseLoading.value,
  coursesError: coursesError.value,
  deleting: deleting.value,
}));
const courseEvents = {
  choose: clickCourse,
  add: clickSave,
  rename: clickRename,
  update: clickUpdate,
  delete: clickDelete,
  retry: fetchCourses,
};
function togglePin() {
  pinned.value = !pinned.value;
  coursesOpen.value = false;
  try {
    Local.set("knowledge:pin-courses", pinned.value);
  } catch {
    /* preference is optional */
  }
}
function startResize(event: PointerEvent) {
  event.preventDefault();
  stopResize?.();
  const start = event.clientX;
  const initial = directoryWidth.value;
  const move = (e: PointerEvent) => {
    directoryWidth.value = Math.max(
      220,
      Math.min(320, width.value - (showCourses.value ? 192 : 12) - 800, initial + e.clientX - start)
    );
  };
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    stopResize = undefined;
  };
  stopResize = stop;
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}
async function clickCourse(code: string) {
  coursesOpen.value = false;
  directoryOpen.value = false;
  if (code === activeCourseCode.value) {
    return;
  }
  activeCourseCode.value = code;
  hasKnowledgeSelection.value = false;
  selectedPath.value = [];
  knowledgeTableRef.value?.close();
  await nextTick();
  if (!disposed && activeCourseCode.value === code) {
    knowledgeTabRef.value?.openDialog(code);
  }
}
function clickNode(id: string, path: string[]) {
  if (!activeCourseCode.value) {
    return;
  }
  selections.set(activeCourseCode.value, { id, path });
  selectedPath.value = path;
  hasKnowledgeSelection.value = true;
  directoryOpen.value = false;
  knowledgeTableRef.value?.open(id, activeCourseCode.value);
}
function treeReady(code: string, nodes: any[]) {
  if (code !== activeCourseCode.value) {
    return;
  }
  const selection = selections.get(code);
  const find = (items: any[], path: string[] = []): any => {
    for (const item of items) {
      const next = [...path, item.nodeName];
      if (String(item.id) === String(selection?.id) && !item.children?.length) {
        return { id: item.id, path: next };
      }
      const found = find(item.children || [], next);
      if (found) {
        return found;
      }
    }
  };
  const current = selection && find(nodes);
  if (current) {
    clickNode(current.id, current.path);
  } else {
    selections.delete(code);
    hasKnowledgeSelection.value = false;
    selectedPath.value = [];
    knowledgeTableRef.value?.close();
  }
}
// 点击新增
function clickSave() {
  courseFormRef.value.openDialog();
}

// 点击重命名
function clickRename(courseId: string) {
  courseFormRef.value.openDialog(courseId, true);
}

// 点击更新
function clickUpdate(courseId: string) {
  courseFormRef.value.openDialog(courseId);
}

// 点击删除
async function clickDelete(courseId: string) {
  await confirmDelete(
    () => removeCourseInfo(courseId),
    () => {
      fetchCourses();
    }
  );
}

// 获取课程列表
async function fetchCourses() {
  if (disposed) {
    return;
  }
  const sequence = ++courseQuerySequence;
  courseLoading.value = true;
  coursesError.value = null;
  try {
    const r = await getCourseSelect();
    if (sequence !== courseQuerySequence || disposed) {
      return;
    }
    courses.value = Array.isArray(r.data) ? r.data : [];
    const current = courses.value.find((item) => item.courseCode === activeCourseCode.value);
    const target = current ?? courses.value[0];
    if (target) {
      if (!current) {
        clickCourse(target.courseCode);
      }
    } else {
      activeCourseCode.value = undefined;
      knowledgeTableRef.value?.close();
    }
  } catch (e: any) {
    if (sequence !== courseQuerySequence || disposed) {
      return;
    }
    const message = String(e?.msg || e?.message || "课程加载失败，请重试");
    const forbidden = getRequestStatus(e) === 403;
    coursesError.value = { message, forbidden };
    if (forbidden) {
      courses.value = [];
      activeCourseCode.value = undefined;
      knowledgeTableRef.value?.close();
    }
    if (pageActive.value && !(e?.isAxiosError && !e?.response)) {
      useMessage().error(message);
    }
  } finally {
    if (sequence === courseQuerySequence && !disposed) {
      courseLoading.value = false;
    }
  }
}

onBeforeUnmount(() => {
  disposed = true;
  courseQuerySequence += 1;
});

// 页面加载完成
onMounted(() => {
  fetchCourses();
});

watch([width, showCourses], () => {
  directoryWidth.value = Math.max(
    220,
    Math.min(directoryWidth.value, 320, width.value - (showCourses.value ? 192 : 12) - 800)
  );
});
watch(isGraph, () => {
  directoryOpen.value = false;
});
onMounted(() => {
  observer = new ResizeObserver((entries) => {
    width.value = entries[0].contentRect.width;
  });
  if (layoutRef.value) {
    observer.observe(layoutRef.value);
  }
});
onBeforeUnmount(() => {
  observer?.disconnect();
  stopResize?.();
});
</script>
<style scoped lang="scss">
.course-management {
  min-height: 0;
}
.knowledge-page {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  padding: 16px;
  overflow: hidden;
}
.knowledge-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
  flex-shrink: 0;
}
.knowledge-header .list-page-header {
  margin: 0;
}
.knowledge-views {
  margin-left: auto;
}
.knowledge-body {
  position: relative;
  display: grid;
  grid-template-columns: var(--directory-width) 12px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}
.knowledge-body.has-courses {
  grid-template-columns: 180px var(--directory-width) 12px minmax(0, 1fr);
}
.pinned-courses {
  min-width: 0;
  overflow: auto;
  padding-right: 12px;
  border-right: 1px solid var(--el-border-color-lighter);
  margin-right: 12px;
}
.course-collapse {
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
    color: var(--el-color-primary);
  }
}
.knowledge-directory {
  min-width: 0;
  overflow: auto;
  padding: 0 12px 12px 0;
}
.directory-resizer {
  cursor: col-resize;
  touch-action: none;
  border-left: 1px solid var(--el-border-color-lighter);
}
.directory-resizer:hover {
  border-color: var(--el-color-primary);
}
.knowledge-content {
  min-width: 0;
  overflow: auto;
  padding-left: 4px;
}
.knowledge-graph-panel {
  min-width: 0;
  overflow: auto;
  grid-column: 2 / -1;
}
.is-graph {
  grid-template-columns: 0 minmax(0, 1fr);
}
.is-graph.has-courses {
  grid-template-columns: 180px minmax(0, 1fr);
}
.is-narrow {
  grid-template-columns: minmax(0, 1fr);
}
.is-narrow .knowledge-directory {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 12;
  width: min(320px, calc(100% - 24px));
  padding: 16px;
  background: var(--el-bg-color-overlay);
  border: 1px solid var(--el-border-color);
  box-shadow: var(--el-box-shadow-light);
  border-radius: 8px;
}
.directory-backdrop {
  position: absolute;
  inset: 0;
  border: 0;
  background: var(--el-overlay-color-lighter);
  z-index: 11;
}
.directory-close {
  margin-bottom: 12px;
}
.directory-toggle {
  margin-bottom: 12px;
}
.course-popover {
  max-height: 65vh;
  display: flex;
  flex-direction: column;
}
.pin-button {
  margin-top: 12px;
}
@media (max-width: 600px) {
  .knowledge-page {
    padding: 12px;
  }
  .knowledge-views {
    margin-left: 0;
    width: 100%;
  }
  .knowledge-header {
    gap: 8px;
  }
}
</style>
