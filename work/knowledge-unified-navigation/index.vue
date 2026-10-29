<template>
  <div ref="layoutRef" class="layout-padding course-management" @keydown.esc="directoryOpen = false">
    <div class="knowledge-page layout-padding-view">
      <header class="knowledge-header">
        <h1 class="list-page-header">知识管理</h1>
        <el-button v-if="!hasNavigation" @click="openNavigation">课程目录</el-button>
        <div class="knowledge-views"><el-radio-group v-model="view" aria-label="知识管理视图"><el-radio-button value="knowledge">知识维护</el-radio-button><el-radio-button value="graph">图谱视图</el-radio-button></el-radio-group></div>
      </header>
      <div class="knowledge-body" :class="{ 'has-navigation': hasNavigation, 'is-narrow': narrow }" :style="{ '--directory-width': directoryWidth + 'px' }">
        <button v-if="narrow && directoryOpen" type="button" class="directory-backdrop" aria-label="关闭课程目录" @click="directoryOpen = false" />
        <aside v-show="hasNavigation || directoryOpen" class="knowledge-navigation" aria-label="课程目录">
          <CourseList v-bind="courseProps" :expanded-course-code="!isGraph && courseExpanded ? activeCourseCode : undefined" :graph="isGraph" v-on="courseEvents">
            <template #title-actions><button type="button" class="course-collapse" :aria-label="narrow ? '关闭课程目录' : '收起课程目录'" :title="narrow ? '关闭课程目录' : '收起课程目录'" @click="closeNavigation"><el-icon><Fold /></el-icon></button></template>
            <template #directory="{ course }">
              <KnowledgeTab v-if="visitedCourses.has(course.courseCode)" :ref="el => setDirectoryRef(course.courseCode, el)" @click-node="(id, path) => clickNode(course.courseCode, id, path)" @tree-ready="treeReady" />
            </template>
          </CourseList>
        </aside>
        <div v-if="hasNavigation" class="directory-resizer" role="separator" aria-label="调整课程目录宽度" aria-orientation="vertical" tabindex="0" :aria-valuenow="directoryWidth" :aria-valuemin="260" :aria-valuemax="360" @keydown.left.prevent="resizeDirectory(directoryWidth - 10)" @keydown.right.prevent="resizeDirectory(directoryWidth + 10)" @pointerdown="startResize" />
        <section v-show="!isGraph" class="knowledge-content">
          <list-load-state v-if="!courses.length" :loading="courseLoading" :error="coursesError" @retry="fetchCourses" />
          <el-empty v-else-if="!hasKnowledgeSelection" description="请选择课程下的章节查看知识点" :image-size="64" />
          <KnowledgeTable ref="knowledgeTableRef" :context-path="contextPath" />
        </section>
        <section v-if="isGraph" class="knowledge-graph-panel">
          <template v-if="activeCourseCode"><div class="graph-context">{{ activeCourse?.courseName }} / 知识图谱</div><KnowledgeGraphOutline :key="activeCourseCode" :course-code="activeCourseCode" /></template>
          <list-load-state v-else :loading="courseLoading" :error="coursesError" @retry="fetchCourses" />
        </section>
      </div>
    </div>
    <CourseForm ref="courseFormRef" @refresh="fetchCourses" />
  </div>
</template>
<script setup lang="ts">
import { Fold } from '@element-plus/icons-vue';
import { useConfirmedDelete } from '/@/hooks/confirmed-delete';
import type { TableLoadError } from '/@/hooks/table';
import { getRequestStatus } from '/@/utils/request-status';
import { usePageActivity, usePageOverlay } from '/@/hooks/page-activity';
import { useMessage } from '/@/hooks/message';
import { getCourseSelect, removeCourseInfo } from '/@/api/course';
import KnowledgeTab from './details/index.vue';
import KnowledgeTable from './details/table.vue';
import CourseList from './course-list.vue';
const CourseForm = defineAsyncComponent(() => import('./form.vue'));
const KnowledgeGraphOutline = defineAsyncComponent(() => import('./details/knowledge-graph-outline.vue'));
const { deleting, confirmDelete } = useConfirmedDelete();
const courses = ref<any[]>([]);
const activeCourseCode = ref<string>();
const activeCourse = computed(() => courses.value.find(c => c.courseCode === activeCourseCode.value));
const courseFormRef = ref();
const courseLoading = ref(false);
const coursesError = ref<TableLoadError | null>(null);
const pageActive = usePageActivity();
let courseQuerySequence = 0;
let disposed = false;
const directoryRefs = new Map<string, any>();
const visitedCourses = reactive(new Set<string>());
const knowledgeTableRef = ref();
const hasKnowledgeSelection = ref(false);
const view = ref('knowledge');
const isGraph = computed(() => view.value === 'graph');
const courseExpanded = ref(true);
const directoryOpen = ref(false);
usePageOverlay(directoryOpen);
const layoutRef = ref<HTMLElement>();
const width = ref(0);
const narrow = computed(() => width.value < 1080);
const collapsed = ref(false);
const hasNavigation = computed(() => !narrow.value && !collapsed.value);
const directoryWidth = ref(300);
let observer: ResizeObserver | undefined;
let stopResize: (() => void) | undefined;
const selections = new Map<string, { id: string; path: string[] }>();
const selectedPath = ref<string[]>([]);
const contextPath = computed(() => [activeCourse.value?.courseName, ...selectedPath.value].filter(Boolean).join(' / '));
const courseProps = computed(() => ({ courses: courses.value, activeCourseCode: activeCourseCode.value, courseLoading: courseLoading.value, coursesError: coursesError.value, deleting: deleting.value }));
const courseEvents = { choose: chooseCourse, add: clickSave, rename: clickRename, update: clickUpdate, delete: clickDelete, retry: fetchCourses, 'add-chapter': addChapter };
function setDirectoryRef(code: string, instance: any) {
  if (instance) directoryRefs.set(code, instance); else directoryRefs.delete(code);
}
function openNavigation() { if (narrow.value) directoryOpen.value = true; else collapsed.value = false; }
function closeNavigation() { directoryOpen.value = false; if (!narrow.value) collapsed.value = true; }
function resizeDirectory(value: number) { directoryWidth.value = Math.max(260, Math.min(360, width.value - 812, value)); }
function startResize(event: PointerEvent) {
  event.preventDefault(); stopResize?.();
  const start = event.clientX, initial = directoryWidth.value;
  const move = (e: PointerEvent) => resizeDirectory(initial + e.clientX - start);
  const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); stopResize = undefined; };
  stopResize = stop; window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
}
function chooseCourse(code: string) {
  if (code === activeCourseCode.value && !isGraph.value) courseExpanded.value = !courseExpanded.value;
  else void clickCourse(code);
  if (isGraph.value) directoryOpen.value = false;
}
async function clickCourse(code: string) {
  if (code === activeCourseCode.value) return;
  activeCourseCode.value = code;
  courseExpanded.value = true;
  hasKnowledgeSelection.value = false;
  selectedPath.value = [];
  knowledgeTableRef.value?.close();
  // Instantiate only visited directories, and keep their search/expansion within this page session.
  if (!isGraph.value) visitedCourses.add(code);
  await nextTick();
  if (!disposed && activeCourseCode.value === code && !isGraph.value) await directoryRefs.get(code)?.openDialog(code);
}
function clickNode(code: string, id: string, path: string[]) {
  if (code !== activeCourseCode.value) return;
  selections.set(code, { id, path }); selectedPath.value = path; hasKnowledgeSelection.value = true;
  directoryOpen.value = false;
  knowledgeTableRef.value?.open(id, code);
}
function treeReady(code: string, nodes: any[]) {
  if (code !== activeCourseCode.value) return;
  const selection = selections.get(code);
  const find = (items: any[], path: string[] = []): any => {
    for (const item of items) {
      const next = [...path, item.nodeName];
      if (String(item.id) === String(selection?.id) && !item.children?.length) return { id: item.id, path: next };
      const found = find(item.children || [], next); if (found) return found;
    }
  };
  const current = selection && find(nodes);
  if (current) clickNode(code, current.id, current.path);
  else { selections.delete(code); hasKnowledgeSelection.value = false; selectedPath.value = []; knowledgeTableRef.value?.close(); }
}
async function addChapter(code: string) {
  view.value = 'knowledge';
  if (activeCourseCode.value !== code) await clickCourse(code);
  else {
    courseExpanded.value = true;
    visitedCourses.add(code);
    await nextTick();
    await directoryRefs.get(code)?.openDialog(code);
  }
  if (!disposed && activeCourseCode.value === code && pageActive.value) directoryRefs.get(code)?.addChapter();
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


watch(narrow, () => { directoryOpen.value = false; });
watch(width, () => { if (!narrow.value) resizeDirectory(directoryWidth.value); });
watch(isGraph, async (graph) => {
  directoryOpen.value = false;
  if (!graph && activeCourseCode.value) {
    const code = activeCourseCode.value;
    const needsLoad = !visitedCourses.has(code);
    visitedCourses.add(code);
    await nextTick();
    if (needsLoad && !disposed && activeCourseCode.value === code) await directoryRefs.get(code)?.openDialog(code);
  }
});
onMounted(() => {
  observer = new ResizeObserver(entries => { width.value = entries[0].contentRect.width; });
  if (layoutRef.value) observer.observe(layoutRef.value);
  fetchCourses();
});
onBeforeUnmount(() => { disposed = true; courseQuerySequence += 1; observer?.disconnect(); stopResize?.(); });
</script>
<style scoped lang="scss">
.course-management {min-height:0;}
.knowledge-page {display:flex;flex-direction:column;min-height:0;height:100%;padding:16px;overflow:hidden;}
.knowledge-header {display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;flex-shrink:0;}
.knowledge-header .list-page-header {margin:0;}
.knowledge-views {margin-left:auto;}
.knowledge-body {position:relative;display:grid;grid-template-columns:minmax(0,1fr);flex:1;min-height:0;}
.knowledge-body.has-navigation {grid-template-columns:var(--directory-width) 12px minmax(0,1fr);}
.knowledge-navigation {min-width:0;min-height:0;overflow:hidden;padding-right:12px;}
.course-collapse {display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--el-text-color-regular);cursor:pointer;&:hover {background:var(--el-fill-color-light);color:var(--el-color-primary);}}
.directory-resizer {cursor:col-resize;touch-action:none;border-left:1px solid var(--el-border-color-lighter);&:hover {border-color:var(--el-color-primary);}}
.knowledge-content,.knowledge-graph-panel {min-width:0;min-height:0;overflow:auto;padding-left:4px;}
.graph-context {color:var(--el-text-color-secondary);font-size:13px;margin:8px 0 16px;}
.is-narrow .knowledge-navigation {position:absolute;inset:0 auto 0 0;z-index:12;width:min(340px,calc(100% - 24px));padding:16px;background:var(--el-bg-color-overlay);border:1px solid var(--el-border-color);box-shadow:var(--el-box-shadow-light);border-radius:8px;}
.directory-backdrop {position:absolute;inset:0;border:0;background:var(--el-overlay-color-lighter);z-index:11;}
@media(max-width:600px) {.knowledge-page {padding:12px;}.knowledge-header {gap:8px;}.knowledge-views {margin-left:0;width:100%;}}
</style>
