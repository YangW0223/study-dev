<template>
  <div class="head-container">
    <div class="head-container-header">
      <div class="head-container-header-input" :class="{ 'has-reset': showReset }">
        <!-- 搜索输入框 -->
        <el-input
          :suffix-icon="Search"
          clearable
          :disabled="disabled"
          :placeholder="placeholder"
          v-model="searchName" />
        <el-button v-if="showReset" @click="searchName = ''">{{ common.resetBtn }}</el-button>
      </div>
      <!-- 折叠 / 全选 控制 -->
      <div class="head-container-header-dropdown">
        <el-checkbox
          v-if="isExpandControl"
          :disabled="disabled || state.loading || !!loadError || !state.list.length"
          :label="common.expandBtn"
          @change="expandChange" />
        <el-checkbox
          v-if="isCheckboxControl"
          :disabled="disabled || state.loading || !!loadError || !state.list.length"
          :label="common.allSelectBtn"
          @change="selectChange" />
      </div>
    </div>
    <list-load-state
      v-if="loadError && state.list.length"
      :error="loadError"
      stale
      @retry="getTree" />
    <!-- 树形结构 -->
    <el-tree
      class="mt20"
      ref="treeRef"
      :node-key="nodeKey"
      highlight-current
      :filter-node-method="filterNode"
      :default-expand-all="defaultExpandAll"
      :default-checked-keys="props.defaultCheckedKeys"
      :show-checkbox="showCheckbox"
      :check-strictly="checkStrictly"
      v-loading="state.loading"
      :props="treeProps"
      :data="state.list"
      @node-click="nodeClick">
      <template #empty>
        <list-load-state
          :loading="state.loading"
          :error="loadError"
          :filtered="!!searchName?.trim()"
          @retry="getTree"
          @reset="searchName = ''" />
      </template>
      <template #default="{ node, data }">
        <slot :node="node" :data="data">{{ node.label }}</slot>
      </template>
    </el-tree>
  </div>
</template>

<script lang="ts" setup>
import { Search } from "@element-plus/icons-vue";
import { useMessage } from "/@/hooks/message";
import { common } from "/@/constant";
import type { TableLoadError } from "/@/hooks/table";
import { getRequestStatus } from "/@/utils/request-status";
import { usePageActivity } from "/@/hooks/page-activity";

// 树节点点击事件
const emit = defineEmits(["node-click"]);
// 组件入参
const props = defineProps({
  // 树结构属性配置
  props: {
    type: Object,
    default: () => {
      return {
        label: "nodeName",
        value: "id",
        children: "children",
      };
    },
  },
  // 输入框占位符
  placeholder: {
    type: String,
    default: "",
  },
  // 查询函数 必须返回 Promise 类型数据
  query: {
    type: Function,
    required: true,
  },
  showReset: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  // 是否在组件挂载时自动加载一次树数据
  autoLoad: {
    type: Boolean,
    default: true,
  },
  // 是否显示折叠/展开按钮
  isExpandControl: {
    type: Boolean,
    default: false,
  },
  // 是否显示全选/全不选按钮
  isCheckboxControl: {
    type: Boolean,
    default: false,
  },
  // 是否默认展开全部节点
  defaultExpandAll: {
    type: Boolean,
    default: false,
  },
  // 是否显示复选框
  showCheckbox: {
    type: Boolean,
    default: false,
  },
  // 默认勾选的节点 key 列表
  defaultCheckedKeys: {
    type: Array as () => string[],
    default: () => [],
  },
  // 是否严格模式
  checkStrictly: {
    type: Boolean,
    default: false,
  },
});
// 树形结构数据
const state = reactive({
  list: [] as any[],
  loading: false,
});
const loadError = ref<TableLoadError | null>(null);
const loaded = ref(false);
const pageActive = usePageActivity();
let querySequence = 0;
let disposed = false;
// 形结构组件实例引用
const treeRef = ref();
// 查询关键字（仅本地过滤使用，不参与接口请求）
const searchName = ref("");
// 当前用于显示标签的字段名（来自 props.props.label，默认 nodeName）
const labelKey = computed(() => (props.props as any)?.label ?? "nodeName");
const nodeKey = computed(() => (props.props as any)?.value ?? "id");
const treeProps = computed(() => {
  const configuredDisabled = (props.props as any)?.disabled;
  return {
    ...props.props,
    disabled: (data: any, node: any) =>
      props.disabled ||
      state.loading ||
      !!loadError.value ||
      (typeof configuredDisabled === "function"
        ? !!configuredDisabled(data, node)
        : configuredDisabled
          ? !!data[configuredDisabled]
          : false),
  };
});

// 获取树形结构数据
async function getTree() {
  if (disposed) {
    return false;
  }
  const sequence = ++querySequence;
  const isCurrent = () => !disposed && sequence === querySequence;
  state.loading = true;
  loadError.value = null;
  // 调用传入的查询函数（不传搜索关键字，搜索仅在前端本地过滤）
  try {
    const r = await props.query();
    if (!isCurrent()) {
      return false;
    }
    state.list = Array.isArray(r?.data) ? r.data : [];
    loaded.value = true;
    await nextTick();
    if (!isCurrent()) {
      return false;
    }
    treeRef.value?.filter(searchName.value.trim());
    return true;
  } catch (e: any) {
    if (!isCurrent()) {
      return false;
    }
    const message = String(e?.msg || e?.data?.msg || e?.message || "加载失败，请重试");
    const forbidden = getRequestStatus(e) === 403;
    loadError.value = { message, forbidden };
    if (forbidden) {
      state.list = [];
    }
    if (pageActive.value && !(e?.isAxiosError && !e?.response)) {
      useMessage().error(message);
    }
    return false;
  } finally {
    if (isCurrent()) {
      state.loading = false;
    }
  }
}

// 本地过滤节点
const filterNode = (value: string, data: any) => {
  if (!value) {
    return true;
  }
  const label = data?.[labelKey.value];
  return typeof label === "string" ? label.includes(value) : false;
};

// 递归收集可勾选节点 id（跳过 disabled）
function collectCheckableKeys(nodes: any[]) {
  const keys: string[] = [];
  const disabledProp = (props.props as any)?.disabled;
  function walk(list: any[]) {
    for (const item of list || []) {
      const isDisabled =
        typeof disabledProp === "function"
          ? !!disabledProp(item)
          : disabledProp
            ? !!item[disabledProp]
            : false;
      if (!isDisabled && item?.[nodeKey.value] != null) {
        keys.push(item[nodeKey.value]);
      }
      if (item?.children?.length) {
        walk(item.children);
      }
    }
  }
  walk(nodes);
  return keys;
}

// 展开/折叠
function expandChange(val: any) {
  const checked = !!val;
  const nodes = treeRef.value?.store?._getAllNodes() ?? [];
  for (let i = 0; i < nodes.length; i++) {
    nodes[i].expanded = checked;
  }
}

// 全选/全不选
function selectChange(val: any) {
  val
    ? treeRef.value?.setCheckedKeys(collectCheckableKeys(state.list))
    : treeRef.value?.setCheckedKeys([]);
}

// 获取已勾选的节点列表
function getCheckedNodes() {
  return treeRef.value?.getCheckedNodes?.() ?? [];
}

// 点击树节点
function nodeClick(item: any) {
  if (props.disabled || state.loading || loadError.value) {
    return;
  }
  emit("node-click", item);
}

// 获取树形结构数据
const getList = () => state.list;

// 监听搜索关键字变化，触发本地过滤
watch(searchName, (val) => {
  treeRef.value?.filter(val.trim());
});

// 同步勾选状态
watch(
  () => props.defaultCheckedKeys,
  (keys) => {
    treeRef.value?.setCheckedKeys(keys);
  },
  { deep: true }
);

// 页面加载完成
onMounted(() => {
  if (props.autoLoad) {
    getTree();
  }
});

onBeforeUnmount(() => {
  disposed = true;
  querySequence += 1;
});

// 暴露方法
defineExpose({
  getTree,
  getCheckedNodes,
  getList,
  isReady: () => loaded.value && !state.loading && !loadError.value,
});
</script>

<style lang="scss" scoped>
.head-container {
  &-header {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;

    &-input {
      flex: 1 1 180px;
      min-width: 0;

      &.has-reset {
        display: flex;
        gap: 8px;
        min-width: 0;

        .el-input {
          flex: 1;
          min-width: 0;
        }
      }
    }

    &-dropdown {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      :deep(.el-checkbox) {
        margin-right: 0;
      }
    }
  }
}
</style>
