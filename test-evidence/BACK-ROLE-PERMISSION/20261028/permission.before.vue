<template>
  <el-dialog
    width="560px"
    class="app-form-dialog"
    title="分配权限"
    v-model="visible"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    :show-close="!submitting">
    <form-load-state
      class="mb15"
      title="角色权限加载失败"
      loading-text="正在加载角色已有权限…"
      :error="selectionError"
      :loading="selectionLoading"
      @retry="loadRoleSelection" />
    <el-scrollbar max-height="500">
      <query-tree
        ref="menuTreeRef"
        placeholder="请输入菜单名称"
        is-expand-control
        is-checkbox-control
        show-checkbox
        :auto-load="false"
        :disabled="selectionLoading || !!selectionError || submitting"
        :default-checked-keys="checkedKeys"
        :checkStrictly="true"
        :props="{ label: 'name', value: 'id', children: 'children' }"
        :query="fetchMenuTree" />
    </el-scrollbar>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="submitting" @click="visible = false">
          {{ common.cancelButtonText }}
        </el-button>
        <el-button
          type="primary"
          :loading="submitting || selectionLoading"
          :disabled="!selectionLoaded || !!selectionError || !menuTreeRef?.isReady?.()"
          @click="clickConfirm">
          {{ common.confirmButtonText }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script lang="ts" setup>
import { usePageOverlay } from "/@/hooks/page-activity";
import { common } from "/@/constant";
import { useMessage } from "/@/hooks/message";
import { useFormSession } from "/@/hooks/form-session";
import { getRequestStatus } from "/@/utils/request-status";
import { getSysRoleMenuIds, updateSysRoleMenu } from "/@/api/admin/role";
import { getSysMenuTree } from "/@/api/admin/menu";

const visible = ref(false);
const { captureSession } = useFormSession(visible);
usePageOverlay(visible);
const submitting = ref(false);
const selectionLoading = ref(false);
const selectionLoaded = ref(false);
const selectionError = ref("");
const menuTreeRef = ref();
const checkedKeys = ref<string[]>([]);
const roleId = ref();
let selectionSequence = 0;
let disposed = false;

// 打开对话框
async function openDialog(row: any) {
  if (submitting.value) {
    return;
  }
  visible.value = true;
  roleId.value = row.roleId;
  checkedKeys.value = [];
  void loadRoleSelection();
  await nextTick();
  if (!disposed && visible.value) {
    menuTreeRef.value?.getTree();
  }
}

async function loadRoleSelection() {
  if (disposed || !visible.value || submitting.value) {
    return;
  }
  const sequence = ++selectionSequence;
  const isCurrent = () => !disposed && visible.value && sequence === selectionSequence;
  selectionLoading.value = true;
  selectionLoaded.value = false;
  selectionError.value = "";
  try {
    const r = await getSysRoleMenuIds(roleId.value);
    if (!isCurrent()) {
      return;
    }
    checkedKeys.value = r.data;
    selectionLoaded.value = true;
  } catch (e: any) {
    if (!isCurrent()) {
      return;
    }
    selectionError.value =
      getRequestStatus(e) === 403
        ? "暂无访问权限，请联系管理员确认"
        : String(e?.msg || e?.message || "请检查网络或稍后重试");
  } finally {
    if (isCurrent()) {
      selectionLoading.value = false;
    }
  }
}

// 查询菜单树
function fetchMenuTree() {
  return getSysMenuTree();
}

// 点击确认
async function clickConfirm() {
  const isCurrent = captureSession();
  if (
    submitting.value ||
    !isCurrent() ||
    !selectionLoaded.value ||
    selectionError.value ||
    !menuTreeRef.value?.isReady?.()
  ) {
    return;
  }
  submitting.value = true;
  try {
    const menuIds = menuTreeRef.value.getCheckedNodes().map((n: any) => n.id);
    await updateSysRoleMenu({ roleId: roleId.value, menuIds });
    if (disposed) {
      return;
    }
    if (isCurrent()) {
      visible.value = false;
      useMessage().success(common.setSuccessText);
    }
  } catch (e: any) {
    if (isCurrent()) {
      useMessage().error(e?.msg || e?.message || "保存失败，请重试");
    }
  } finally {
    if (!disposed) {
      submitting.value = false;
    }
  }
}

watch(
  visible,
  (open) => {
    if (!open) {
      selectionSequence += 1;
      selectionLoading.value = false;
    }
  },
  { flush: "sync" }
);

onBeforeUnmount(() => {
  disposed = true;
  selectionSequence += 1;
});

defineExpose({ openDialog });
</script>
