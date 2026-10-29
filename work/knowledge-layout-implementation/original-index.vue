<template>
  <div class="layout-padding course-management">
    <splitpanes>
      <pane class="ml10">
        <splitpanes>
          <pane size="25" v-loading="courseLoading">
            <div class="layout-padding-auto layout-padding-view">
              <div class="course">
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
                <div v-else class="list">
                  <div
                    class="item"
                    v-for="item in courses"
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
              </div>
            </div>
          </pane>
          <pane v-show="courses.length" class="ml8" :size="knowledgeTreeSize">
            <div class="layout-padding-auto layout-padding-view">
              <KnowledgeTab ref="knowledgeTabRef" @click-node="clickNode" @click-tab="clickTab" />
            </div>
          </pane>
          <pane v-show="courses.length && !isGraph" class="ml8" size="45">
            <div class="layout-padding-auto layout-padding-view">
              <el-empty
                v-if="!hasKnowledgeSelection"
                description="请选择章节或知识点查看详情"
                :image-size="64" />
              <KnowledgeTable ref="knowledgeTableRef" />
            </div>
          </pane>
        </splitpanes>
      </pane>
    </splitpanes>
    <CourseForm ref="courseFormRef" @refresh="fetchCourses" />
  </div>
</template>

<script setup lang="ts">
import { useConfirmedDelete } from "/@/hooks/confirmed-delete";
import { MoreFilled, Plus } from "@element-plus/icons-vue";
import type { TableLoadError } from "/@/hooks/table";
import { getRequestStatus } from "/@/utils/request-status";
import { usePageActivity } from "/@/hooks/page-activity";
import { useMessage } from "/@/hooks/message";
import { getCourseSelect, removeCourseInfo } from "/@/api/course";
import KnowledgeTab from "./details/index.vue";
import KnowledgeTable from "./details/table.vue";
const { deleting, confirmDelete } = useConfirmedDelete();
const CourseForm = defineAsyncComponent(() => import("./form.vue"));

const courses = ref<any[]>([]);
const activeCourseCode = ref();
const courseFormRef = ref();
const courseLoading = ref(false);
const coursesError = ref<TableLoadError | null>(null);
const pageActive = usePageActivity();
let courseQuerySequence = 0;
let disposed = false;
const knowledgeTabRef = ref();
const knowledgeTableRef = ref();
const isGraph = ref(false);
const knowledgeTreeSize = ref(30);
const hasKnowledgeSelection = ref(false);

// 点击课程
function clickCourse(courseCode: string) {
  activeCourseCode.value = courseCode;
  hasKnowledgeSelection.value = false;
  knowledgeTableRef.value.close();
  knowledgeTabRef.value.openDialog(activeCourseCode.value);
}

// 点击tab
function clickTab(tabName: string) {
  switch (tabName) {
    case "knowledge":
      knowledgeTreeSize.value = 30;
      isGraph.value = false;
      break;
    case "graph":
      knowledgeTreeSize.value = 75;
      isGraph.value = true;
      break;
    default:
  }
}

// 点击树节点
function clickNode(id: string) {
  hasKnowledgeSelection.value = true;
  knowledgeTableRef.value.open(id, activeCourseCode.value);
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
</script>

<style lang="scss" scoped>
.course {
  height: 100%;
  display: flex;
  flex-direction: column;

  .title {
    height: 5%;
    display: flex;
    align-items: center;
    justify-content: space-between;

    .desc {
      margin-top: 20px;
      font-size: 18px;
      font-weight: bold;
      color: rgba(85, 85, 85, 0.9);
    }

    .add {
      margin-top: 20px;
      color: rgba(85, 85, 85, 0.9);
      cursor: pointer;
      &:hover:not(.is-active) {
        opacity: 0.5;
      }
    }
  }

  .list {
    height: 70%;
    display: flex;
    flex-direction: column;
    margin: 0 -10px;
    margin-top: 5%;

    .item {
      border-bottom: 1px solid rgba(242, 238, 238, 1);
      padding: 4% 10px;
      cursor: pointer;

      &:hover {
        background-color: var(--el-fill-color-light);
      }

      &.is-active {
        background-color: #e9edff;
        .type .name {
          color: var(--el-color-primary);
        }
      }

      .type {
        display: flex;
        align-items: center;
        justify-content: space-between;

        .name {
          font-size: 16px;
          color: rgba(150, 150, 150, 1);
        }
      }

      .knowledge {
        font-size: 16px;
        color: rgba(150, 150, 150, 1);
      }
    }
  }
}
.course-choice,
.course-action {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.course-choice {
  text-align: left;
}
.course-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
