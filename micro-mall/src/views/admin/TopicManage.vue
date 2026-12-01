<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminTopics, addTopic, updateTopic, updateTopicStatus, deleteTopic, uploadImage
} from '@/api/admin'

const list = ref([])
const loading = ref(false)
const load = async () => {
  loading.value = true
  try { list.value = await getAdminTopics() } finally { loading.value = false }
}
onMounted(load)

const dialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const form = reactive({
  id: null, title: '', subtitle: '', cover: '', rule: '', productIds: '', skin: '', sort: 0, status: 1
})
const resetForm = () => Object.assign(form, {
  id: null, title: '', subtitle: '', cover: '', rule: '', productIds: '', skin: '', sort: 0, status: 1
})
const openAdd = () => { resetForm(); isEdit.value = false; dialogVisible.value = true }
const openEdit = async row => {
  resetForm()
  try {
    const full = await getAdminTopic(row.id)
    Object.assign(form, {
      id: full.id, title: full.title, subtitle: full.subtitle, cover: full.cover,
      rule: full.rule, productIds: full.product_ids || '', skin: full.skin || '', sort: full.sort, status: full.status
    })
  } catch (e) { ElMessage.error(e.message || '加载失败') }
  isEdit.value = true
  dialogVisible.value = true
}
const save = async () => {
  if (!form.title.trim()) return ElMessage.warning('标题不能为空')
  saving.value = true
  try {
    const payload = {
      title: form.title, subtitle: form.subtitle, cover: form.cover, rule: form.rule,
      productIds: form.productIds, skin: form.skin, sort: form.sort, status: form.status
    }
    if (isEdit.value) await updateTopic(form.id, payload)
    else await addTopic(payload)
    ElMessage.success(isEdit.value ? '已更新' : '已新增')
    dialogVisible.value = false
    load()
  } catch (e) { ElMessage.error(e.message || '保存失败') } finally { saving.value = false }
}
const onStatusChange = async (row, val) => {
  const next = val ? 1 : 0
  try { await updateTopicStatus(row.id, next); ElMessage.success(next ? '已上线' : '已下线'); load() }
  catch { load() }
}
const onDelete = async row => {
  try {
    await ElMessageBox.confirm(`确定删除专题「${row.title}」吗？`, '提示', { type: 'warning' })
    await deleteTopic(row.id); ElMessage.success('已删除'); load()
  } catch { /* 取消 */ }
}
const beforeUpload = file => {
  if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name)) { ElMessage.error('仅支持 jpg/jpeg/png/gif/webp'); return false }
  if (file.size > 500 * 1024) { ElMessage.error('图片不能超过 500KB'); return false }
  return true
}
const doUpload = async ({ file }) => {
  try { form.cover = await uploadImage(file); ElMessage.success('上传成功') }
  catch (e) { ElMessage.error(e.message) }
}
const SKINS = [
  { label: '默认', value: '' },
  { label: '新春 (spring)', value: 'spring' }
]
</script>

<template>
  <div class="topic-manage">
    <div class="page-head">
      <h2>专题管理</h2>
      <el-button type="primary" @click="openAdd">+ 新增专题</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border stripe>
      <el-table-column label="头图" width="130">
        <template #default="{ row }">
          <el-image v-if="row.cover" :src="row.cover" fit="cover" class="cover" :preview-src-list="[row.cover]" preview-teleported />
          <span v-else class="muted">无</span>
        </template>
      </el-table-column>
      <el-table-column label="标题" min-width="160" prop="title" show-overflow-tooltip />
      <el-table-column label="副标题" min-width="180" prop="subtitle" show-overflow-tooltip />
      <el-table-column label="皮肤" width="110">
        <template #default="{ row }">{{ row.skin ? row.skin : '默认' }}</template>
      </el-table-column>
      <el-table-column label="商品数" width="90">
        <template #default="{ row }">{{ (row.product_ids || '').split(',').filter(Boolean).length }}</template>
      </el-table-column>
      <el-table-column label="排序" width="80" prop="sort" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'">{{ Number(row.status) === 1 ? '已上线' : '已下线' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="上下线" width="80">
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

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑专题' : '新增专题'" width="600px">
      <el-form label-width="90px">
        <el-form-item label="氛围头图">
          <div class="upload-row">
            <el-upload :show-file-list="false" :before-upload="beforeUpload" :http-request="doUpload" accept=".jpg,.jpeg,.png,.gif,.webp">
              <el-button>选择头图</el-button>
            </el-upload>
            <el-image v-if="form.cover" :src="form.cover" fit="cover" class="form-cover" :preview-src-list="[form.cover]" preview-teleported />
            <el-button v-if="form.cover" link type="danger" @click="form.cover = ''">移除</el-button>
          </div>
          <div class="upload-tip">建议 750x300，不超过 500KB</div>
        </el-form-item>
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="100" show-word-limit placeholder="专题标题" />
        </el-form-item>
        <el-form-item label="副标题">
          <el-input v-model="form.subtitle" maxlength="255" placeholder="一句话副标题" />
        </el-form-item>
        <el-form-item label="活动规则">
          <el-input v-model="form.rule" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="活动规则说明" />
        </el-form-item>
        <el-form-item label="聚合商品">
          <el-input v-model="form.productIds" placeholder="商品 id，逗号分隔，如 1,2,8,9,10" />
        </el-form-item>
        <el-form-item label="联动皮肤">
          <el-select v-model="form.skin" placeholder="选择皮肤" style="width: 220px">
            <el-option v-for="s in SKINS" :key="s.value" :label="s.label" :value="s.value" />
          </el-select>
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
.topic-manage { padding: 4px; }
.page-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.page-head h2 { margin: 0; font-size: 18px; }
.cover { width: 110px; height: 44px; border-radius: 4px; background: #f5f5f5; }
.form-cover { width: 200px; height: 80px; border-radius: 4px; background: #f5f5f5; }
.muted { color: #999; font-size: 12px; }
.upload-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.upload-tip { font-size: 12px; color: #999; margin-top: 4px; }
.tip-inline { margin-left: 10px; }
</style>
