<template><div class="course" v-loading="courseLoading">
                <div class="title">
                  <div class="desc">课程列表</div>
                  <button
                    type="button"
                    v-auth="'knowledge_add'"
                    class="add course-action"
                    aria-label="新增课程"
                    @click="clickSave">
                    <el-icon size="20"><Plus /></el-icon>
                  </button>
                </div>
                <list-load-state
                  v-if="coursesError && courses.length"
                  :error="coursesError"
                  stale
                  @retry="fetchCourses" />
                <list-load-state
                  v-if="!courses.length"
                  :loading="courseLoading"
                  :error="coursesError"
                  @retry="fetchCourses" />
                <template v-else><label class="course-search">课程搜索<el-input v-model="search" clearable placeholder="搜索课程名称" /></label><div class="list">
                  <div
                    class="item"
                    v-for="item in filteredCourses"
                    :key="item.courseCode"
                    :class="{ 'is-active': activeCourseCode === item.courseCode }"
                    @click="!courseLoading && clickCourse(item.courseCode)">
                    <div class="type">
                      <button
                        type="button"
                        class="name course-choice"
                        :disabled="courseLoading"
                        :aria-pressed="activeCourseCode === item.courseCode"
                        @click.stop="clickCourse(item.courseCode)">
                        {{ item.courseName }}
                      </button>
                      <el-dropdown :show-timeout="70" :hide-timeout="50">
                        <button
                          type="button"
                          class="course-action"
                          v-auths="['knowledge_edit', 'knowledge_del']"
                          :disabled="courseLoading"
                          :aria-label="`${item.courseName}的操作`"
                          @click.stop>
                          <el-icon size="20"><MoreFilled /></el-icon>
                        </button>
                        <template #dropdown>
                          <el-dropdown-menu>
                            <el-dropdown-item
                              v-auth="'knowledge_edit'"
                              @click="clickRename(item.courseId)"
                              >重命名</el-dropdown-item
                            >
                            <el-dropdown-item
                              v-auth="'knowledge_edit'"
                              @click="clickUpdate(item.courseId)"
                              >更新</el-dropdown-item
                            >
                            <el-dropdown-item
                              v-auth="'knowledge_del'"
                              :disabled="deleting"
                              @click="clickDelete(item.courseId)"
                              >删除</el-dropdown-item
                            >
                          </el-dropdown-menu>
                        </template>
                      </el-dropdown>
                    </div>
                    <div class="knowledge">{{ item.knowledgePointCount }}个知识点</div>
                  </div>
                </div>
              <el-empty v-if="!filteredCourses.length" description="没有匹配的课程" :image-size="40" /></template></div></template>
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
<style scoped lang="scss">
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
</style>