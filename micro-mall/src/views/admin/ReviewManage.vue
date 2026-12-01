<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminReviews, updateReviewStatus, replyReview, deleteReview, setReviewEssence } from '@/api/admin'

const list = ref([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ keyword: '', rating: '', status: '', page: 1, pageSize: 10 })

const load = async () => {
  loading.value = true
  try {
    const res = await getAdminReviews({ ...query })
    list.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}
onMounted(load)

const stars = n => '★★★★★☆☆☆☆☆'.slice(5 - n, 10 - n)
const parseImages = s => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }

// 精华 / 取消精华
const onEssence = async (row, val) => {
  const next = val ? 1 : 0
  try {
    await setReviewEssence(row.id, next)
    row.is_essence = next
    ElMessage.success(next ? '已设为精华' : '已取消精华')
  } catch { row.is_essence = next ? 0 : 1 }
}

// 显示 / 隐藏
const onStatusChange = async (row, val) => {
  const next = val ? 1 : 0
  row.status = next
  try {
    await updateReviewStatus(row.id, next)
    ElMessage.success(next ? '已显示' : '已隐藏')
    load()
  } catch { row.status = next ? 0 : 1; load() }
}

// 商家回复
const replyDialog = ref(false)
const replyForm = reactive({ id: null, reply: '' })
const openReply = row => {
  replyForm.id = row.id
  replyForm.reply = row.reply || ''
  replyDialog.value = true
}
const submitReply = async () => {
  if (!replyForm.reply.trim()) return ElMessage.warning('请输入回复内容')
  try {
    await replyReview(replyForm.id, replyForm.reply.trim())
    ElMessage.success('回复已保存')
    replyDialog.value = false
    load()
  } catch (e) { ElMessage.error(e.message || '保存失败') }
}

// 删除
const onDelete = async row => {
  try {
    await ElMessageBox.confirm(`确定删除该条评价吗？此操作不可恢复。`, '提示', { type: 'warning' })
    await deleteReview(row.id)
    ElMessage.success('已删除')
    load()
  } catch { /* 取消 */ }
}
</script>

<template>
  <div class="review-manage">
    <div class="page-head"><h2>评价审核管理</h2></div>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="搜索内容 / 商品 / 用户" clearable style="width:240px" @keyup.enter="query.page=1;load()" />
      <el-select v-model="query.rating" placeholder="评分" clearable style="width:120px" @change="query.page=1;load()">
        <el-option v-for="n in 5" :key="n" :label="n + ' 星'" :value="n" />
      </el-select>
      <el-select v-model="query.status" placeholder="状态" clearable style="width:130px" @change="query.page=1;load()">
        <el-option label="已显示" :value="1" />
        <el-option label="待审核/已隐藏" :value="0" />
      </el-select>
      <el-button @click="query.page=1;load()">查询</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border stripe>
      <el-table-column label="商品" min-width="200">
        <template #default="{ row }">
          <div class="prod-cell">
            <img v-if="row.productImage" :src="row.productImage" class="prod-img" />
            <div>
              <div class="prod-name">{{ row.productName }}</div>
              <div class="muted">ID {{ row.product_id }}</div>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="用户" width="120">
        <template #default="{ row }">{{ row.nickname || `用户${row.user_id}` }}</template>
      </el-table-column>
      <el-table-column label="评分" width="100">
        <template #default="{ row }"><span class="stars">{{ stars(row.rating) }}</span></template>
      </el-table-column>
      <el-table-column label="评价内容" min-width="260">
        <template #default="{ row }">
          <div>{{ row.content || '（无文字评价）' }}</div>
          <div v-if="parseImages(row.images).length" class="rev-imgs">
            <el-image v-for="(u, i) in parseImages(row.images)" :key="i" :src="u" fit="cover" class="rev-thumb"
              :preview-src-list="parseImages(row.images)" :initial-index="i" preview-teleported />
          </div>
          <div class="muted likes-row">赞 {{ row.likes || 0 }}</div>
        </template>
      </el-table-column>
      <el-table-column label="商家回复" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.reply" class="reply-text">{{ row.reply }}</span>
          <span v-else class="muted">未回复</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="110">
        <template #default="{ row }">
          <el-tag :type="Number(row.status) === 1 ? 'success' : 'warning'">
            {{ Number(row.status) === 1 ? '已显示' : '已隐藏' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="时间" width="160">
        <template #default="{ row }">{{ row.created_at }}</template>
      </el-table-column>
      <el-table-column label="显示" width="70">
        <template #default="{ row }">
          <el-switch :model-value="Number(row.status) === 1" @change="val => onStatusChange(row, val)" />
        </template>
      </el-table-column>
      <el-table-column label="精华" width="80">
        <template #default="{ row }">
          <el-switch :model-value="Number(row.is_essence) === 1" active-text="精" @change="val => onEssence(row, val)" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openReply(row)">回复</el-button>
          <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      class="pager" background layout="total, prev, pager, next"
      :total="total" :current-page="query.page" :page-size="query.pageSize"
      @current-change="p => { query.page = p; load() }" />

    <el-dialog v-model="replyDialog" title="商家回复" width="480px">
      <el-input
        v-model="replyForm.reply" type="textarea" :rows="4"
        placeholder="请输入回复内容（≤500 字）" maxlength="500" show-word-limit
      />
      <template #footer>
        <el-button @click="replyDialog=false">取消</el-button>
        <el-button type="primary" @click="submitReply">保存回复</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.review-manage { padding: 4px; }
.page-head h2 { margin: 0 0 12px; font-size: 18px; }
.toolbar { display: flex; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; align-items: center; }
.prod-cell { display: flex; gap: 10px; align-items: center; }
.prod-img { width: 44px; height: 44px; object-fit: cover; border-radius: 4px; background: #f5f5f5; }
.prod-name { font-weight: 600; font-size: 13px; }
.muted { color: #999; font-size: 12px; }
.stars { color: #faad14; letter-spacing: 1px; }
.reply-text { color: #1890ff; font-size: 12px; }
.rev-imgs { display: flex; gap: 6px; margin: 6px 0; flex-wrap: wrap; }
.rev-thumb { width: 48px; height: 48px; border-radius: 4px; background: #f5f5f5; }
.likes-row { margin-top: 2px; }
.pager { margin-top: 16px; justify-content: flex-end; display: flex; }
</style>
