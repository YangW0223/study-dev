from pathlib import Path
stage=Path(__file__).parent
old=(stage/'original-index.vue').read_text()
course=old[old.index('<div class="course">'):old.index('\n            </div>\n          </pane>')]
course=course.replace('<div class="course">','<div class="course" v-loading="courseLoading">',1)
script='''
<script setup lang="ts">
const props = defineProps<{ courses: any[]; activeCourseCode?: string; courseLoading: boolean; coursesError: any; deleting: boolean }>();
const emit = defineEmits(['choose', 'add', 'rename', 'update', 'delete', 'retry']);
const { courses, activeCourseCode, courseLoading, coursesError, deleting } = toRefs(props);
import { MoreFilled, Plus } from '@element-plus/icons-vue';
const search = ref('');
const filteredCourses = computed(() => courses.value.filter(item => String(item.courseName || '').includes(search.value.trim())));
const clickCourse = (id: string) => emit('choose', id);
const clickSave = () => emit('add');
const clickRename = (id: string) => emit('rename', id);
const clickUpdate = (id: string) => emit('update', id);
const clickDelete = (id: string) => emit('delete', id);
const fetchCourses = () => emit('retry');
</script>
'''
course=course.replace('<div v-else class="list">','<template v-else><label class="course-search">课程搜索<el-input v-model="search" clearable placeholder="搜索课程名称" /></label><div class="list">').replace('v-for="item in courses"','v-for="item in filteredCourses"')
# close template inserted around list
course=course.rsplit('</div>',1)[0]+'<el-empty v-if="!filteredCourses.length" description="没有匹配的课程" :image-size="40" /></template></div>'
style='''<style scoped lang="scss">
.course {display:flex;flex-direction:column;min-height:120px;max-height:100%;color:var(--el-text-color-primary);}
.title,.type {display:flex;align-items:center;justify-content:space-between;gap:8px;}
.title {margin-bottom:12px;font-weight:600;}
.course-search {display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--el-text-color-secondary);margin-bottom:10px;}
.list {overflow:auto;min-height:0;}
.item {padding:10px 8px;border-radius:6px;cursor:pointer;}
.item:hover {background:var(--el-fill-color-light);}
.item.is-active {background:var(--el-color-primary-light-9);color:var(--el-color-primary);}
.knowledge {font-size:12px;color:var(--el-text-color-secondary);margin-top:3px;}
.course-choice,.course-action {border:0;padding:0;background:transparent;color:inherit;font:inherit;cursor:pointer;}
.course-choice {text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;}
.course-action {display:inline-flex;align-items:center;justify-content:center;min-width:28px;min-height:28px;}
</style>'''
(stage/'course-list.vue').write_text('<template>'+course+'</template>'+script+style)
# Keep original course loading/write protection functions.
logic=old[old.index('// 点击新增'):old.index('</script>')]
parent='''<template>
  <div ref="layoutRef" class="layout-padding course-management" @keydown.esc="directoryOpen = false">
    <div class="knowledge-page layout-padding-view">
      <header class="knowledge-header">
        <h1 class="list-page-header">知识管理</h1>
        <el-popover v-model:visible="coursesOpen" placement="bottom-start" :width="280" trigger="click">
          <template #reference><el-button :loading="courseLoading">{{ activeCourse?.courseName || '选择课程' }} ▾</el-button></template>
          <div class="course-popover"><CourseList v-bind="courseProps" v-on="courseEvents" />
          <el-button v-if="canPin" class="pin-button" @click="togglePin">{{ pinned ? '取消固定课程列表' : '固定课程列表' }}</el-button></div>
        </el-popover>
        <div class="knowledge-views"><el-radio-group v-model="view" aria-label="知识管理视图"><el-radio-button value="knowledge">知识维护</el-radio-button><el-radio-button value="graph">图谱视图</el-radio-button></el-radio-group></div>
      </header>
      <list-load-state v-if="!courses.length" :loading="courseLoading" :error="coursesError" @retry="fetchCourses" />
      <div v-else class="knowledge-body" :class="{ 'has-courses': showCourses, 'is-narrow': narrow, 'is-graph': isGraph }" :style="{ '--directory-width': directoryWidth + 'px' }">
        <aside v-if="showCourses" class="pinned-courses"><div class="unpin"><el-button link @click="togglePin">收起课程列表</el-button></div><CourseList v-bind="courseProps" v-on="courseEvents" /></aside>
        <button v-if="narrow && directoryOpen && !isGraph" type="button" class="directory-backdrop" aria-label="关闭章节目录" @click="directoryOpen = false" />
        <aside v-show="!isGraph && (!narrow || directoryOpen)" class="knowledge-directory" aria-label="章节目录">
          <el-button v-if="narrow" class="directory-close" @click="directoryOpen = false">关闭目录</el-button>
          <KnowledgeTab ref="knowledgeTabRef" @click-node="clickNode" @tree-ready="treeReady" />
        </aside>
        <div v-if="!narrow && !isGraph" class="directory-resizer" role="separator" aria-label="调整知识目录宽度" aria-orientation="vertical" @pointerdown="startResize" />
        <section v-show="!isGraph" class="knowledge-content">
          <el-button v-if="narrow" class="directory-toggle" @click="directoryOpen = true">章节目录</el-button>
          <el-empty v-if="!hasKnowledgeSelection" description="请选择章节查看知识点" :image-size="64" />
          <KnowledgeTable ref="knowledgeTableRef" :context-path="contextPath" />
        </section>
        <section v-if="isGraph && activeCourseCode" class="knowledge-graph-panel"><KnowledgeGraphOutline :key="activeCourseCode" :course-code="activeCourseCode" /></section>
      </div>
    </div>
    <CourseForm ref="courseFormRef" @refresh="fetchCourses" />
  </div>
</template>
<script setup lang="ts">
import { useConfirmedDelete } from '/@/hooks/confirmed-delete';
import type { TableLoadError } from '/@/hooks/table';
import { getRequestStatus } from '/@/utils/request-status';
import { usePageActivity, usePageOverlay } from '/@/hooks/page-activity';
import { useMessage } from '/@/hooks/message';
import { Local } from '/@/utils/storage';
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
const knowledgeTabRef = ref();
const knowledgeTableRef = ref();
const hasKnowledgeSelection = ref(false);
const view = ref('knowledge');
const isGraph = computed(() => view.value === 'graph');
const coursesOpen = ref(false);
const directoryOpen = ref(false);
usePageOverlay(coursesOpen);
usePageOverlay(directoryOpen);
const layoutRef = ref<HTMLElement>();
const width = ref(0);
const narrow = computed(() => width.value < 1080);
const canPin = computed(() => width.value >= 1360);
const pinned = ref(false);
try { pinned.value = Local.get('knowledge:pin-courses') === true; } catch { /* use default */ }
const showCourses = computed(() => pinned.value && canPin.value);
const directoryWidth = ref(240);
let observer: ResizeObserver | undefined;
let stopResize: (() => void) | undefined;
const selections = new Map<string, { id: string; path: string[] }>();
const selectedPath = ref<string[]>([]);
const contextPath = computed(() => [activeCourse.value?.courseName, ...selectedPath.value].filter(Boolean).join(' / '));
const courseProps = computed(() => ({ courses: courses.value, activeCourseCode: activeCourseCode.value, courseLoading: courseLoading.value, coursesError: coursesError.value, deleting: deleting.value }));
const courseEvents = { choose: clickCourse, add: clickSave, rename: clickRename, update: clickUpdate, delete: clickDelete, retry: fetchCourses };
function togglePin() {
  pinned.value = !pinned.value;
  coursesOpen.value = false;
  try { Local.set('knowledge:pin-courses', pinned.value); } catch { /* preference is optional */ }
}
function startResize(event: PointerEvent) {
  event.preventDefault();
  stopResize?.();
  const start = event.clientX;
  const initial = directoryWidth.value;
  const move = (e: PointerEvent) => { directoryWidth.value = Math.max(220, Math.min(320, width.value - (showCourses.value ? 192 : 12) - 800, initial + e.clientX - start)); };
  const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); stopResize = undefined; };
  stopResize = stop;
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}
async function clickCourse(code: string) {
  coursesOpen.value = false;
  directoryOpen.value = false;
  if (code === activeCourseCode.value) return;
  activeCourseCode.value = code;
  hasKnowledgeSelection.value = false;
  selectedPath.value = [];
  knowledgeTableRef.value?.close();
  await nextTick();
  if (!disposed && activeCourseCode.value === code) knowledgeTabRef.value?.openDialog(code);
}
function clickNode(id: string, path: string[]) {
  if (!activeCourseCode.value) return;
  selections.set(activeCourseCode.value, { id, path });
  selectedPath.value = path;
  hasKnowledgeSelection.value = true;
  directoryOpen.value = false;
  knowledgeTableRef.value?.open(id, activeCourseCode.value);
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
  if (current) clickNode(current.id, current.path);
  else { selections.delete(code); hasKnowledgeSelection.value = false; selectedPath.value = []; knowledgeTableRef.value?.close(); }
}
'''
parent+=logic+'''\nwatch(isGraph, () => { directoryOpen.value = false; });
onMounted(() => {
  observer = new ResizeObserver(entries => { width.value = entries[0].contentRect.width; });
  if (layoutRef.value) observer.observe(layoutRef.value);
});
onBeforeUnmount(() => { observer?.disconnect(); stopResize?.(); });
</script>
<style scoped lang="scss">
.course-management {min-height:0;}
.knowledge-page {display:flex;flex-direction:column;min-height:0;height:100%;padding:16px;overflow:hidden;}
.knowledge-header {display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;flex-shrink:0;}
.knowledge-header .list-page-header {margin:0;}
.knowledge-views {margin-left:auto;}
.knowledge-body {position:relative;display:grid;grid-template-columns:var(--directory-width) 12px minmax(0,1fr);flex:1;min-height:0;}
.knowledge-body.has-courses {grid-template-columns:180px var(--directory-width) 12px minmax(0,1fr);}
.pinned-courses {min-width:0;overflow:auto;padding-right:12px;border-right:1px solid var(--el-border-color-lighter);margin-right:12px;}
.unpin {margin-bottom:12px;text-align:right;}
.knowledge-directory {min-width:0;overflow:auto;padding:0 12px 12px 0;}
.directory-resizer {cursor:col-resize;touch-action:none;border-left:1px solid var(--el-border-color-lighter);}
.directory-resizer:hover {border-color:var(--el-color-primary);}
.knowledge-content {min-width:0;overflow:auto;padding-left:4px;}
.knowledge-graph-panel {min-width:0;overflow:auto;grid-column:2 / -1;}
.is-graph {grid-template-columns:0 minmax(0,1fr);}
.is-graph.has-courses {grid-template-columns:180px minmax(0,1fr);}
.is-narrow {grid-template-columns:minmax(0,1fr);}
.is-narrow .knowledge-directory {position:absolute;inset:0 auto 0 0;z-index:12;width:min(320px,calc(100% - 24px));padding:16px;background:var(--el-bg-color-overlay);border:1px solid var(--el-border-color);box-shadow:var(--el-box-shadow-light);border-radius:8px;}
.directory-backdrop {position:absolute;inset:0;border:0;background:var(--el-overlay-color-lighter);z-index:11;}
.directory-close {margin-bottom:12px;}
.directory-toggle {margin-bottom:12px;}
.course-popover {max-height:65vh;display:flex;flex-direction:column;}
.pin-button {margin-top:12px;}
@media(max-width:600px) {.knowledge-page {padding:12px;}.knowledge-views {margin-left:0;width:100%;}.knowledge-header {gap:8px;}}
</style>
'''
(stage/'index.vue').write_text(parent)
# Directory component: move view tabs to page; keep its existing protected actions.
d=(stage/'original-directory.vue').read_text()
d=d.replace('<el-tabs v-model="activeName" @tab-change="tabChange">\n    <el-tab-pane label="列表/更新" :name="knowledgeTabName">','<div class="knowledge-directory-content">\n      <div class="directory-heading"><strong>知识目录</strong>')
d=d.replace('      </el-row>','      </el-row></div>',1).replace('            新增\n','            新增章\n',1).replace('<el-scrollbar max-height="700">','<div class="directory-tree">').replace('</el-scrollbar>','</div>')
a=d.index('    </el-tab-pane>');b=d.index('</template>',a)
d=d[:a]+'  </div>\n'+d[b:]
a=d.index('// 图谱依赖');b=d.index('// 获取知识树',a)
d=d[:a]+'''const emit = defineEmits(['click-node', 'tree-ready']);
const knowledgeTreeRef = ref();
const courseCode = ref();
const knowledgeFormRef = ref();
let openSequence = 0;
async function openDialog(code: string) {
  const seq = ++openSequence;
  courseCode.value = code;
  await nextTick();
  const ready = await knowledgeTreeRef.value?.getTree?.();
  if (seq === openSequence && ready) emit('tree-ready', code, knowledgeTreeRef.value.getList());
}
'''+d[b:]
d=d.replace('emit("click-node", item.id);','''const findPath = (items: any[], path: string[] = []): string[] | undefined => {
      for (const candidate of items) {
        const next = [...path, candidate.nodeName];
        if (String(candidate.id) === String(item.id)) return next;
        const found = findPath(candidate.children || [], next); if (found) return found;
      }
    };
    emit('click-node', item.id, findPath(knowledgeTreeRef.value.getList()) || [item.nodeName]);''')
d=d.replace('knowledgeTreeRef.value?.getTree?.();','openDialog(courseCode.value);')
d=d.replace('const ready = await openDialog(courseCode.value);','const ready = await knowledgeTreeRef.value?.getTree?.();')
d=d[:d.index(':deep(.el-tabs__item)')]+''' .directory-heading {display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;}
.directory-heading :deep(.mb8) {margin-bottom:0 !important;}
.directory-tree :deep(.head-container-header) {flex-direction:column;align-items:stretch;}
.directory-tree :deep(.head-container-header-input) {flex:initial;}
.directory-tree :deep(.el-tree-node__content) {min-height:36px;height:auto;}
.knowledge-tree-node .name {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.knowledge-tree-node .right {width:auto;gap:6px;}
</style>'''
(stage/'directory.vue').write_text(d)
t=(stage/'original-table.vue').read_text().replace('    <h1 class="list-page-header">知识点</h1>','')
t=t.replace('<el-row class="list-toolbar">','<el-row class="list-toolbar knowledge-toolbar">\n      <div class="knowledge-context">{{ contextPath }}</div>',1)
t=t.replace('<el-button v-auth="\'knowledge_add\'"','<el-button @click="getDataList">刷新</el-button>\n        <el-button v-auth="\'knowledge_add\'"',1).replace('{{ common.addBtn }}','新增知识点',1).replace('      width="20%"\n','')
t=t.replace('align="center" width="150"','align="center" fixed="right" width="150"')
t=t.replace('const visible = ref(false);',"defineProps<{ contextPath?: string }>();\nconst visible = ref(false);")
t=t.replace('    invalidateQuery();\n    state.dataList = [];','    invalidateQuery();\n    if (state.pagination) state.pagination.current = 1;\n    state.dataList = [];',1)
t=t.replace('<style lang="scss" scoped>','''<style lang="scss" scoped>
.knowledge-toolbar {align-items:center;gap:12px;}
.knowledge-context {flex:1;min-width:0;overflow-wrap:anywhere;color:var(--el-text-color-secondary);font-size:13px;}
''')
(stage/'table.vue').write_text(t)
