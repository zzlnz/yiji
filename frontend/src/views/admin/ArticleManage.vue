<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminArticles, getAdminArticle, addArticle, updateArticle, updateArticleStatus, deleteArticle
} from '@/api/admin'
import MediaPicker from '@/components/admin/MediaPicker.vue'

const list = ref([])
const loading = ref(false)
const load = async () => {
  loading.value = true
  try { list.value = await getAdminArticles() } catch (e) { ElMessage.error(e.message || '加载失败') } finally { loading.value = false }
}
onMounted(load)

const dialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const form = reactive({
  id: null, title: '', cover: '', summary: '', category: '', relatedProductIds: '',
  author: '衣集编辑部', content: '', sort: 0, status: 1
})
const resetForm = () => Object.assign(form, {
  id: null, title: '', cover: '', summary: '', category: '', relatedProductIds: '',
  author: '衣集编辑部', content: '', sort: 0, status: 1
})
const openAdd = () => { resetForm(); isEdit.value = false; dialogVisible.value = true }
const openEdit = async row => {
  resetForm()
  try {
    const full = await getAdminArticle(row.id)
    Object.assign(form, {
      id: full.id, title: full.title, cover: full.cover, summary: full.summary,
      category: full.category, relatedProductIds: full.related_product_ids || '',
      author: full.author, content: full.content || '', sort: full.sort, status: full.status
    })
  } catch (e) { ElMessage.error(e.message || '加载失败'); return }
  isEdit.value = true
  dialogVisible.value = true
}
const save = async () => {
  if (!form.title.trim()) return ElMessage.warning('标题不能为空')
  saving.value = true
  try {
    const payload = {
      title: form.title, cover: form.cover, summary: form.summary, category: form.category,
      relatedProductIds: form.relatedProductIds, author: form.author, content: form.content,
      sort: form.sort, status: form.status
    }
    if (isEdit.value) await updateArticle(form.id, payload)
    else await addArticle(payload)
    ElMessage.success(isEdit.value ? '已更新' : '已新增')
    dialogVisible.value = false
    load()
  } catch (e) { ElMessage.error(e.message || '保存失败') } finally { saving.value = false }
}
const onStatusChange = async (row, val) => {
  const next = val ? 1 : 0
  try { await updateArticleStatus(row.id, next); ElMessage.success(next ? '已发布' : '已存草稿'); load() }
  catch (e) { ElMessage.error(e.message || '操作失败'); load() }
}
const onDelete = async row => {
  try {
    await ElMessageBox.confirm(`确定删除文章「${row.title}」吗？`, '提示', { type: 'warning' })
  } catch { return }
  try {
    await deleteArticle(row.id); ElMessage.success('已删除'); load()
  } catch (e) { ElMessage.error(e.message || '删除失败') }
}
const mediaVisible = ref(false)
const onMediaConfirm = url => { form.cover = Array.isArray(url) ? url[0] : url }
const CATEGORIES = ['选购指南', '使用技巧', '新品资讯']
</script>

<template>
  <div class="article-manage">
    <div class="page-head">
      <h2>资讯管理</h2>
      <el-button type="primary" @click="openAdd">+ 新增文章</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border stripe>
      <el-table-column label="封面" width="130">
        <template #default="{ row }">
          <el-image v-if="row.cover" :src="row.cover" fit="cover" class="cover" :preview-src-list="[row.cover]" preview-teleported />
          <span v-else class="muted">无</span>
        </template>
      </el-table-column>
      <el-table-column label="标题" min-width="200" show-overflow-tooltip prop="title" />
      <el-table-column label="分类" width="110">
        <template #default="{ row }"><el-tag size="small">{{ row.category || '未分类' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="作者" width="120" prop="author" show-overflow-tooltip />
      <el-table-column label="浏览" width="80" prop="views" />
      <el-table-column label="排序" width="80" prop="sort" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'">{{ Number(row.status) === 1 ? '已发布' : '草稿' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="发布" width="80">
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

    <el-dialog v-model="dialogVisible" class="admin-scroll-dialog" :title="isEdit ? '编辑文章' : '新增文章'" width="640px" top="6vh">
      <el-form label-width="90px">
        <el-form-item label="封面图">
          <div class="upload-row">
            <el-button @click="mediaVisible = true">{{ form.cover ? '更换封面' : '从媒体库选择' }}</el-button>
            <el-image v-if="form.cover" :src="form.cover" fit="cover" class="form-cover" :preview-src-list="[form.cover]" preview-teleported />
            <el-button v-if="form.cover" link type="danger" @click="form.cover = ''">移除</el-button>
          </div>
          <div class="upload-tip">来自站内媒体库，或直接上传新图；建议 720×400，单张不超过 500KB。</div>
        </el-form-item>
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="150" show-word-limit placeholder="文章标题" />
        </el-form-item>
        <el-form-item label="摘要">
          <el-input v-model="form.summary" type="textarea" :rows="2" maxlength="255" show-word-limit placeholder="一句话摘要，列表页展示" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.category" filterable allow-create default-first-option placeholder="选择或输入分类" style="width: 220px">
            <el-option v-for="c in CATEGORIES" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="关联商品">
          <el-input v-model="form.relatedProductIds" placeholder="商品 id，逗号分隔，如 1,2,3" />
        </el-form-item>
        <el-form-item label="作者">
          <el-input v-model="form.author" maxlength="50" />
        </el-form-item>
        <el-form-item label="正文 HTML">
          <el-input v-model="form.content" type="textarea" :rows="10" placeholder="支持 <p>/<h3>/<img>/<table> 等 HTML 标签；图片建议用站内 /images/... 地址" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="999" />
          <span class="muted tip-inline">数值越大越靠前</span>
        </el-form-item>
        <el-form-item label="发布">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="发布" inactive-text="草稿" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <MediaPicker v-model="mediaVisible" title="选择文章封面" :initial="form.cover" @confirm="onMediaConfirm" />
  </div>
</template>

<style scoped>
.article-manage { padding: 4px; }
.page-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.page-head h2 { margin: 0; font-size: 18px; }
.cover { width: 110px; height: 62px; border-radius: 4px; background: var(--admin-fill); }
.form-cover { width: 140px; height: 78px; border-radius: 4px; background: var(--admin-fill); }
.muted { color: var(--admin-text-3); font-size: 12px; }
.upload-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.upload-tip { font-size: 12px; color: var(--admin-text-3); margin-top: 4px; }
.tip-inline { margin-left: 10px; }
</style>
