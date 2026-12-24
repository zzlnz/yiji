<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminCategories, addCategory, updateCategory, deleteCategory } from '@/api/admin'
import MediaPicker from '@/components/admin/MediaPicker.vue'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminTableCard from '@/components/admin/AdminTableCard.vue'
import AdminMobileList from '@/components/admin/AdminMobileList.vue'

const loading = ref(false)
const rows = ref([])

const tree = computed(() =>
  rows.value
    .filter(r => r.level === 1)
    .map(r => {
      const children = rows.value.filter(c => c.parent_id === r.id)
      return { ...r, children: children.length ? children : undefined }
    })
)
const topCategories = computed(() => rows.value.filter(r => r.level === 1))
const mobileRows = computed(() => tree.value.flatMap(r => [r, ...(r.children || [])]))

const load = async () => {
  loading.value = true
  try {
    rows.value = await getAdminCategories()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}
onMounted(load)

/* ---------- 新增 / 编辑 ---------- */
const dialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const form = reactive({ id: null, name: '', isSecond: false, parentId: null, image: '', sort: 0 })

const openAdd = () => {
  isEdit.value = false
  Object.assign(form, { id: null, name: '', isSecond: false, parentId: null, image: '', sort: 0 })
  dialogVisible.value = true
}

const openEdit = row => {
  isEdit.value = true
  Object.assign(form, {
    id: row.id,
    name: row.name,
    isSecond: row.level === 2,
    parentId: row.parent_id,
    image: row.image,
    sort: row.sort
  })
  dialogVisible.value = true
}

const mediaVisible = ref(false)
const onMediaConfirm = url => { form.image = Array.isArray(url) ? url[0] : url }

const save = async () => {
  if (!form.name.trim()) return ElMessage.warning('请输入分类名称')
  if (!isEdit.value && form.isSecond && !form.parentId) return ElMessage.warning('请选择上级分类')
  saving.value = true
  try {
    if (isEdit.value) {
      await updateCategory(form.id, { name: form.name.trim(), image: form.image, sort: form.sort })
    } else {
      await addCategory({
        name: form.name.trim(),
        parentId: form.isSecond ? form.parentId : null,
        image: form.image
      })
    }
    ElMessage.success(isEdit.value ? '编辑成功' : '新增成功')
    dialogVisible.value = false
    load()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    saving.value = false
  }
}

/* ---------- 删除 ---------- */
const remove = async row => {
  try {
    await ElMessageBox.confirm(`确定删除分类「${row.name}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteCategory(row.id)
    ElMessage.success('删除成功')
    load()
  } catch (e) {
    ElMessage.error(e.message)
  }
}

/* ---------- 上移 / 下移（同级内重排 sort） ---------- */
const siblingsOf = row =>
  rows.value
    .filter(r => r.level === row.level && (r.parent_id ?? null) === (row.parent_id ?? null))
    .sort((a, b) => a.sort - b.sort || a.id - b.id)

const move = async (row, dir) => {
  const siblings = siblingsOf(row)
  const i = siblings.findIndex(r => r.id === row.id)
  const j = i + dir
  if (j < 0 || j >= siblings.length) return
  ;[siblings[i], siblings[j]] = [siblings[j], siblings[i]]
  try {
    // 重排后统一编号，仅提交 sort 有变化的分类
    await Promise.all(
      siblings
        .map((r, idx) => (r.sort === idx + 1 ? null : updateCategory(r.id, { name: r.name, image: r.image, sort: idx + 1 })))
        .filter(Boolean)
    )
    load()
  } catch (e) {
    ElMessage.error(e.message)
  }
}
</script>

<template>
  <div class="page">
    <AdminPageHeader
      eyebrow="CATALOG / 02"
      title="分类管理"
      subtitle="两级树形、分类图与排序，在同一个页面里维护。"
    >
      <template #actions>
        <el-button type="primary" @click="openAdd">新增分类</el-button>
      </template>
    </AdminPageHeader>

    <AdminTableCard :loading="loading">
      <el-table :data="tree" row-key="id" default-expand-all :tree-props="{ children: 'children' }" class="admin-desktop-table">
      <el-table-column prop="name" label="分类名称" min-width="180" />
      <el-table-column label="级别" width="100">
        <template #default="{ row }">
          <el-tag :type="row.level === 1 ? 'primary' : 'success'" size="small">
            {{ row.level === 1 ? '一级' : '二级' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="code" label="编号" width="100" />
      <el-table-column label="图片" width="90">
        <template #default="{ row }">
          <el-image
            v-if="row.image"
            :src="row.image"
            :preview-src-list="[row.image]"
            preview-teleported
            fit="cover"
            class="cell-img"
          />
          <span v-else class="no-image">无</span>
        </template>
      </el-table-column>
      <el-table-column prop="sort" label="排序" width="80" />
      <el-table-column label="操作" width="230" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" :disabled="siblingsOf(row)[0]?.id === row.id" @click="move(row, -1)">上移</el-button>
          <el-button link type="primary" :disabled="siblingsOf(row).at(-1)?.id === row.id" @click="move(row, 1)">下移</el-button>
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="remove(row)">删除</el-button>
        </template>
        </el-table-column>
      </el-table>


      <AdminMobileList :loading="loading" :empty="!rows.length" empty-text="暂无分类">
        <article v-for="row in mobileRows" :key="row.id" class="admin-mobile-card">
          <div class="amc-head">
            <div class="amc-prod">
              <el-image v-if="row.image" :src="row.image" :preview-src-list="[row.image]" preview-teleported fit="cover" class="amc-prod-img" />
              <div class="amc-prod-body">
                <div class="amc-title">{{ row.name }}</div>
                <div class="amc-sub">编号 {{ row.code }} · 排序 {{ row.sort }}</div>
              </div>
            </div>
            <el-tag :type="row.level === 1 ? 'primary' : 'success'" size="small">
              {{ row.level === 1 ? '一级' : '二级' }}
            </el-tag>
          </div>
          <div class="amc-foot">
            <span class="amc-sub">{{ row.level === 1 ? '一级分类' : '二级分类' }}</span>
            <div class="amc-actions">
              <el-button size="small" :disabled="siblingsOf(row)[0]?.id === row.id" @click="move(row, -1)">上移</el-button>
              <el-button size="small" :disabled="siblingsOf(row).at(-1)?.id === row.id" @click="move(row, 1)">下移</el-button>
              <el-button size="small" @click="openEdit(row)">编辑</el-button>
              <el-button size="small" type="danger" @click="remove(row)">删除</el-button>
            </div>
          </div>
        </article>
      </AdminMobileList>
    </AdminTableCard>

    <el-dialog v-model="dialogVisible" class="admin-scroll-dialog" :title="isEdit ? '编辑分类' : '新增分类'" width="480px" top="6vh" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="分类名称" required>
          <el-input v-model="form.name" maxlength="50" placeholder="请输入分类名称" />
        </el-form-item>
        <el-form-item v-if="!isEdit" label="是否二级">
          <el-radio-group v-model="form.isSecond">
            <el-radio :value="false">一级分类</el-radio>
            <el-radio :value="true">二级分类</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="!isEdit && form.isSecond" label="上级分类" required>
          <el-select v-model="form.parentId" placeholder="请选择上级分类" style="width: 100%">
            <el-option v-for="c in topCategories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="分类图片">
          <div class="upload-row">
            <el-button @click="mediaVisible = true">{{ form.image ? '更换图片' : '从媒体库选择' }}</el-button>
            <el-image v-if="form.image" :src="form.image" fit="cover" class="preview-img" />
            <el-button v-if="form.image" link type="danger" @click="form.image = ''">移除</el-button>
          </div>
          <div class="upload-tip">来自站内媒体库，或直接上传新图；单张不超过 500KB。</div>
        </el-form-item>
        <el-form-item v-if="isEdit" label="排序">
          <el-input-number v-model="form.sort" :min="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <MediaPicker v-model="mediaVisible" title="选择分类图片" :initial="form.image" @confirm="onMediaConfirm" />
  </div>
</template>

<style scoped>
.cell-img {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-xs);
}
.no-image {
  color: var(--admin-text-3);
  font-size: 12px;
}
.upload-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.preview-img {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-xs);
}
.upload-tip {
  font-size: 12px;
  color: var(--admin-text-2);
  line-height: 1.6;
}
</style>
