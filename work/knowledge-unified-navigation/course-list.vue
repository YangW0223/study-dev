<template>
  <div class="course" v-loading="courseLoading">
    <div class="title"><strong>{{ graph ? '课程列表' : '课程目录' }}</strong><div class="title-actions">
      <button type="button" v-auth="'knowledge_add'" class="course-action" aria-label="新增课程" title="新增课程" @click="emit('add')"><el-icon size="18"><Plus /></el-icon></button><slot name="title-actions" />
    </div></div>
    <list-load-state v-if="coursesError && courses.length" :error="coursesError" stale @retry="emit('retry')" />
    <label class="course-search">课程搜索<el-input v-model="search" clearable placeholder="搜索课程名称" /></label>
    <list-load-state v-if="!courses.length" :loading="courseLoading" :error="coursesError" @retry="emit('retry')" />
    <div v-else class="list">
      <div v-for="item in courses" v-show="matches(item)" :key="item.courseCode" class="item">
        <div class="course-row" :class="{ 'is-active': activeCourseCode === item.courseCode }">
          <button type="button" class="course-choice" :title="item.courseName" :disabled="courseLoading" :aria-pressed="activeCourseCode === item.courseCode" :aria-expanded="graph ? undefined : expandedCourseCode === item.courseCode" @click="emit('choose', item.courseCode)">
            <el-icon v-if="!graph" class="course-arrow" :class="{ 'is-expanded': expandedCourseCode === item.courseCode }"><ArrowRight /></el-icon>
            <span class="course-name">{{ item.courseName }}</span><span class="course-count" :title="`${item.knowledgePointCount}个知识点`">{{ item.knowledgePointCount }}</span>
          </button>
          <el-dropdown :show-timeout="70" :hide-timeout="50">
            <button type="button" class="course-action" v-auths="graph ? ['knowledge_edit', 'knowledge_del'] : ['knowledge_add', 'knowledge_edit', 'knowledge_del']" :disabled="courseLoading" :aria-label="`${item.courseName}的操作`" @click.stop><el-icon><MoreFilled /></el-icon></button>
            <template #dropdown><el-dropdown-menu>
              <el-dropdown-item v-if="!graph" v-auth="'knowledge_add'" @click="emit('add-chapter', item.courseCode)">新增章</el-dropdown-item>
              <el-dropdown-item v-auth="'knowledge_edit'" @click="emit('rename', item.courseId)">重命名</el-dropdown-item>
              <el-dropdown-item v-auth="'knowledge_edit'" @click="emit('update', item.courseId)">编辑课程</el-dropdown-item>
              <el-dropdown-item v-auth="'knowledge_del'" :disabled="deleting" @click="emit('delete', item.courseId)">删除课程</el-dropdown-item>
            </el-dropdown-menu></template>
          </el-dropdown>
        </div>
        <div v-show="!graph && expandedCourseCode === item.courseCode" class="course-directory-branch"><slot name="directory" :course="item" /></div>
      </div>
      <el-empty v-if="!courses.some(matches)" description="没有匹配的课程" :image-size="40" />
    </div>
  </div>
</template>
<script setup lang="ts">
import { ArrowRight, MoreFilled, Plus } from '@element-plus/icons-vue';
const props = defineProps<{ courses: any[]; activeCourseCode?: string; expandedCourseCode?: string; graph: boolean; courseLoading: boolean; coursesError: any; deleting: boolean }>();
const emit = defineEmits(['choose', 'add', 'rename', 'update', 'delete', 'retry', 'add-chapter']);
const search = ref('');
const matches = (item: any) => String(item.courseName || '').includes(search.value.trim());
// Filter visibility instead of destroying branch instances so searches preserve navigation sessions.
const { courses, activeCourseCode, expandedCourseCode, graph, courseLoading, coursesError, deleting } = toRefs(props);
</script>
<style scoped lang="scss">
.course {display:flex;flex-direction:column;min-height:0;height:100%;color:var(--el-text-color-primary);}
.title {display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:32px;margin-bottom:10px;}
.title-actions {display:flex;align-items:center;gap:4px;flex-shrink:0;}
.course-search {display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--el-text-color-secondary);margin-bottom:12px;}
.list {overflow:auto;min-height:0;flex:1;}
.item {margin-bottom:4px;}
.course-row {display:flex;align-items:center;gap:4px;border-radius:6px;padding:4px;min-height:40px;}
.course-row:hover {background:var(--el-fill-color-light);}
.course-row.is-active {background:var(--el-color-primary-light-9);color:var(--el-color-primary);}
.course-choice,.course-action {border:0;padding:0;background:transparent;color:inherit;font:inherit;cursor:pointer;}
.course-choice {display:flex;align-items:center;gap:8px;text-align:left;flex:1;min-width:0;min-height:32px;}
.course-name {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;}
.course-count {font-size:12px;font-variant-numeric:tabular-nums;color:var(--el-text-color-secondary);}
.course-arrow {font-size:12px;color:var(--el-text-color-secondary);}
.course-arrow.is-expanded {transform:rotate(90deg);}
.course-action {display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;flex-shrink:0;border-radius:4px;&:hover {background:var(--el-fill-color-light);color:var(--el-color-primary);}}
.course-directory-branch {padding:12px 0 12px 16px;margin-left:10px;border-left:1px solid var(--el-border-color-lighter);}
</style>
