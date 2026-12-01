<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminBanners, addBanner, updateBanner, updateBannerStatus, deleteBanner, uploadImage
} from '@/api/admin'

const list = ref([])
const loading = ref(false)
const load = async () => {
  loading.value = true
  try { list.value = await getAdminBanners() } finally { loading.value = false }
}
onMounted(load)

// 新增 / 编辑
const dialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const form = reactive({ id: null, image: '', title: '', link: '', sort: 0, status: 1 })

const resetForm = () => {
  form.id = null; form.image = ''; form.title = ''; form.link = ''; form.sort = 0; form.status = 1
}
const openAdd = () => { resetForm(); isEdit.value = false; dialogVisible.value = true }
const openEdit = row => {
  Object.assign(form, { id: row.id, image: row.image, title: row.title, link: row.link, sort: row.sort, status: row.status })
  isEdit.value = true
  dialogVisible.value = true
}
const save = async () => {
  if (!form.image) return ElMessage.warning('请上传轮播图片')
  saving.value = true
  try {
    const payload = { image: form.image, title: form.title, link: form.link, sort: form.sort, status: form.status }
    if (isEdit.value) await updateBanner(form.id, payload)
    else await addBanner(payload)
    ElMessage.success(isEdit.value ? '已更新' : '已新增')
    dialogVisible.value = false
    load()
  } catch (e) { ElMessage.error(e.message || '保存失败') } finally { saving.value = false }
}

// 上下线切换
const onStatusChange = async (row, val) => {
  const next = val ? 1 : 0
  row.status = next
  try {
    await updateBannerStatus(row.id, next)
    ElMessage.success(next ? '已上线' : '已下线')
    load()
  } catch { row.status = next ? 0 : 1; load() }
}

// 删除
const onDelete = async row => {
  try {
    await ElMessageBox.confirm(`确定删除轮播「${row.title || row.id}」吗？`, '提示', { type: 'warning' })
    await deleteBanner(row.id)
    ElMessage.success('已删除')
    load()
  } catch { /* 取消 */ }
}

// 图片上传
const beforeUpload = file => {
  if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name)) { ElMessage.error('仅支持 jpg/jpeg/png/gif/webp'); return false }
  if (file.size > 500 * 1024) { ElMessage.error('图片不能超过 500KB'); return false }
  return true
}
const doUpload = async ({ file }) => {
  try {
    const data = await uploadImage(file)
    form.image = data.url
    ElMessage.success('上传成功')
  } catch (e) { ElMessage.error(e.message) }
}
</script>

<template>
  <div class="banner-manage">
    <div class="page-head">
      <h2>轮播管理</h2>
      <el-button type="primary" @click="openAdd">+ 新增轮播</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border stripe>
      <el-table-column label="预览" width="160">
        <template #default="{ row }">
          <el-image :src="row.image" fit="cover" class="banner-preview" :preview-src-list="[row.image]" preview-teleported />
        </template>
      </el-table-column>
      <el-table-column label="标题" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.title || '（无标题）' }}</template>
      </el-table-column>
      <el-table-column label="跳转链接" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.link">{{ row.link }}</span>
          <span v-else class="muted">不跳转</span>
        </template>
      </el-table-column>
      <el-table-column label="排序" width="80" prop="sort" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'">
            {{ Number(row.status) === 1 ? '已上线' : '已下线' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="上下线" width="90">
        <template #default="{ row }">
          <el-switch :model-value="Number(row.status) === 1" @change="val => onStatusChange(row, val)" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEdit(row)">编辑</el-button>
          <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑轮播' : '新增轮播'" width="520px">
      <el-form label-width="90px">
        <el-form-item label="轮播图片" required>
          <div class="upload-row">
            <el-upload :show-file-list="false" :before-upload="beforeUpload" :http-request="doUpload" accept=".jpg,.jpeg,.png,.gif,.webp">
              <el-button>选择图片</el-button>
            </el-upload>
            <el-image v-if="form.image" :src="form.image" fit="cover" class="form-preview" :preview-src-list="[form.image]" preview-teleported />
            <el-button v-if="form.image" link type="danger" @click="form.image = ''">移除</el-button>
          </div>
          <div class="upload-tip">支持 jpg/jpeg/png/gif/webp，不超过 500KB</div>
        </el-form-item>
        <el-form-item label="标题">
          <el-input v-model="form.title" placeholder="选填，如：限时秒杀 特惠抢购" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="跳转链接">
          <el-input v-model="form.link" placeholder="站内路径如 /product/1，或 http(s) 外链；留空则不跳转" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="999" />
          <span class="muted tip-inline">数值越大越靠前</span>
        </el-form-item>
        <el-form-item label="上线">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="上线" inactive-text="下线" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.banner-manage { padding: 4px; }
.page-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.page-head h2 { margin: 0; font-size: 18px; }
.banner-preview { width: 140px; height: 56px; border-radius: 4px; background: #f5f5f5; }
.muted { color: #999; font-size: 12px; }
.upload-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.form-preview { width: 160px; height: 64px; border-radius: 4px; background: #f5f5f5; }
.upload-tip { font-size: 12px; color: #999; margin-top: 4px; }
.tip-inline { margin-left: 10px; }
</style>
