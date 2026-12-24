<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminFilterBar from '@/components/admin/AdminFilterBar.vue'
import AdminTableCard from '@/components/admin/AdminTableCard.vue'
import AdminMobileList from '@/components/admin/AdminMobileList.vue'
import { formatTime } from '@/utils/format'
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
  } catch (e) {
    ElMessage.error(e.message || '加载失败')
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
  } catch (e) {
    row.is_essence = next ? 0 : 1
    ElMessage.error(e.message || '操作失败')
  }
}

// 显示 / 隐藏
const onStatusChange = async (row, val) => {
  const next = val ? 1 : 0
  row.status = next
  try {
    await updateReviewStatus(row.id, next)
    ElMessage.success(next ? '已显示' : '已隐藏')
    load()
  } catch (e) {
    row.status = next ? 0 : 1
    ElMessage.error(e.message || '操作失败')
    load()
  }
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
  } catch { return }
  try {
    await deleteReview(row.id)
    ElMessage.success('已删除')
    load()
  } catch (e) { ElMessage.error(e.message || '删除失败') }
}
</script>

<template>
  <div class="review-manage">
    <AdminPageHeader
      eyebrow="MARKETING / 05"
      title="评价审核管理"
      subtitle="把真实评价放出来，把违规内容收回去；支持回复与精华。"
    />

    <AdminFilterBar :more-count="2">
      <template #primary>
        <el-input v-model="query.keyword" aria-label="搜索评价内容、商品或用户" placeholder="搜索内容 / 商品 / 用户" clearable style="width:240px" @keyup.enter="query.page=1;load()" />
      </template>
      <template #more>
        <el-select v-model="query.rating" placeholder="评分" clearable style="width:120px" @change="query.page=1;load()">
          <el-option v-for="n in 5" :key="n" :label="n + ' 星'" :value="n" />
        </el-select>
        <el-select v-model="query.status" placeholder="状态" clearable style="width:130px" @change="query.page=1;load()">
          <el-option label="已显示" :value="1" />
          <el-option label="待审核/已隐藏" :value="0" />
        </el-select>
      </template>
      <template #actions>
        <el-button type="primary" @click="query.page=1;load()">查询</el-button>
      </template>
    </AdminFilterBar>

    <AdminTableCard :loading="loading">
      <el-table :data="list" stripe class="admin-desktop-table">
      <el-table-column label="商品" min-width="180">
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
      <el-table-column label="用户" width="80">
        <template #default="{ row }">{{ row.nickname || `用户${row.user_id}` }}</template>
      </el-table-column>
      <el-table-column label="评分" width="110">
        <template #default="{ row }"><span class="stars">{{ stars(row.rating) }}</span></template>
      </el-table-column>
      <el-table-column label="评价内容" min-width="220">
        <template #default="{ row }">
          <div>{{ row.content || '（无文字评价）' }}</div>
          <div v-if="parseImages(row.images).length" class="rev-imgs">
            <el-image v-for="(u, i) in parseImages(row.images)" :key="i" :src="u" fit="cover" class="rev-thumb"
              :preview-src-list="parseImages(row.images)" :initial-index="i" preview-teleported />
          </div>
          <div class="muted likes-row">赞 {{ row.likes || 0 }} · {{ formatTime(row.created_at) }}</div>
        </template>
      </el-table-column>
      <el-table-column label="商家回复" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.reply" class="reply-text">{{ row.reply }}</span>
          <span v-else class="muted">未回复</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="130">
        <template #default="{ row }">
          <div class="status-cell">
            <el-tag :type="Number(row.status) === 1 ? 'success' : 'warning'">
              {{ Number(row.status) === 1 ? '已显示' : '已隐藏' }}
            </el-tag>
            <el-switch :model-value="Number(row.status) === 1" :aria-label="`显示评价 ${row.id}`" @change="val => onStatusChange(row, val)" />
          </div>
        </template>
      </el-table-column>
      <el-table-column label="精华" width="100">
        <template #default="{ row }">
          <el-switch :model-value="Number(row.is_essence) === 1" active-text="精" :aria-label="`设为精华 ${row.id}`" @change="val => onEssence(row, val)" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openReply(row)">回复</el-button>
          <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
      </el-table>


      <AdminMobileList :loading="loading" :empty="!list.length" empty-text="暂无评价">
        <article v-for="row in list" :key="row.id" class="admin-mobile-card">
          <div class="amc-head">
            <div class="amc-prod">
              <img v-if="row.productImage" :src="row.productImage" class="amc-prod-img" alt="" />
              <div class="amc-prod-body">
                <div class="amc-title">{{ row.productName }}</div>
                <div class="amc-sub">{{ row.nickname || `用户${row.user_id}` }} · ID {{ row.product_id }}</div>
              </div>
            </div>
            <el-tag :type="Number(row.status) === 1 ? 'success' : 'warning'" size="small">
              {{ Number(row.status) === 1 ? '已显示' : '已隐藏' }}
            </el-tag>
          </div>
          <div class="amc-grid">
            <div class="amc-field amc-field--wide">
              <span class="amc-label">评分</span>
              <span class="amc-value stars">{{ stars(row.rating) }}</span>
            </div>
            <div class="amc-field amc-field--wide">
              <span class="amc-label">评价内容</span>
              <span class="amc-value">{{ row.content || '（无文字评价）' }}</span>
              <div v-if="parseImages(row.images).length" class="rev-imgs">
                <el-image v-for="(u, i) in parseImages(row.images)" :key="i" :src="u" fit="cover" class="rev-thumb"
                  :preview-src-list="parseImages(row.images)" :initial-index="i" preview-teleported />
              </div>
              <span class="amc-sub">赞 {{ row.likes || 0 }} · {{ formatTime(row.created_at) }}</span>
            </div>
            <div class="amc-field amc-field--wide">
              <span class="amc-label">商家回复</span>
              <span class="amc-value" :class="{ 'amc-value--muted': !row.reply }">{{ row.reply || '未回复' }}</span>
            </div>
          </div>
          <div class="amc-foot">
            <div class="amc-status-row">
              <el-switch :model-value="Number(row.status) === 1" :aria-label="`显示评价 ${row.id}`" @change="val => onStatusChange(row, val)" />
              <span class="amc-sub">显示</span>
              <el-switch :model-value="Number(row.is_essence) === 1" active-text="精" :aria-label="`设为精华 ${row.id}`" @change="val => onEssence(row, val)" />
            </div>
            <div class="amc-actions">
              <el-button size="small" @click="openReply(row)">回复</el-button>
              <el-button size="small" type="danger" @click="onDelete(row)">删除</el-button>
            </div>
          </div>
        </article>
      </AdminMobileList>

      <template #footer>
        <el-pagination
          background layout="total, prev, pager, next"
          :total="total" :current-page="query.page" :page-size="query.pageSize"
          @current-change="p => { query.page = p; load() }" />
      </template>
    </AdminTableCard>

    <el-dialog v-model="replyDialog" class="admin-scroll-dialog" title="商家回复" width="480px" top="6vh">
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
.prod-cell { display: flex; gap: 10px; align-items: center; }
.prod-img { width: 44px; height: 44px; object-fit: cover; border-radius: var(--radius-xs); background: var(--admin-fill); }
.prod-name { font-weight: 600; font-size: 13px; }
.muted { color: var(--admin-text-3); font-size: 12px; }
.stars { color: var(--admin-warning); letter-spacing: 1px; }
.reply-text { color: var(--admin-primary); font-size: 12px; }
.rev-imgs { display: flex; gap: 6px; margin: 6px 0; flex-wrap: wrap; }
.rev-thumb { width: 48px; height: 48px; border-radius: var(--radius-xs); background: var(--admin-fill); }
.likes-row { margin-top: 2px; }
.status-cell { display: flex; align-items: center; gap: 6px; }
</style>
