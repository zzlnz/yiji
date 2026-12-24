<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { getAddresses, addAddress, updateAddress, removeAddress, setDefaultAddress } from '@/api/shop'
import PageState from '@/components/PageState.vue'

const route = useRoute()
const router = useRouter()
const list = ref([])
const loading = ref(true)
const error = ref(false)
const showForm = ref(false)
const editing = ref(null)
const saving = ref(false)
const form = reactive({ receiver: '', phone: '', detail: '', isDefault: false })

const rules = {
  receiver: [{ required: true, message: '请填写收货人' }],
  phone: [{ validator: v => !v || /^1\d{10}$/.test(v) || '手机号格式不正确' }],
  detail: [{ required: true, message: '请填写详细地址' }]
}

const load = async () => {
  loading.value = true
  error.value = false
  try {
    list.value = await getAddresses()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(async () => {
  await load()
  // 结算页「维护地址簿」跳转时直接打开新增表单
  if (route.query.add) openAdd()
})

const openAdd = () => {
  editing.value = null
  Object.assign(form, { receiver: '', phone: '', detail: '', isDefault: false })
  showForm.value = true
}

const openEdit = a => {
  editing.value = a
  Object.assign(form, { receiver: a.receiver, phone: a.phone, detail: a.detail, isDefault: !!a.is_default })
  showForm.value = true
}

const onSave = async () => {
  if (saving.value) return
  saving.value = true
  try {
    const payload = { receiver: form.receiver, phone: form.phone, detail: form.detail, isDefault: form.isDefault }
    if (editing.value) await updateAddress(editing.value.id, payload)
    else await addAddress(payload)
    showToast('已保存')
    showForm.value = false
    await load()
  } catch (e) {
    showToast(e.message)
  } finally {
    saving.value = false
  }
}

const onRemove = async a => {
  try {
    await showConfirmDialog({ title: '删除地址', message: `确定删除「${a.receiver}」的收货地址吗？` })
  } catch { return }
  try {
    await removeAddress(a.id)
    showToast('已删除')
    await load()
  } catch (e) { showToast(e.message) }
}

const onDefault = async a => {
  try {
    await setDefaultAddress(a.id)
    showToast('已设为默认地址')
    await load()
  } catch (e) { showToast(e.message) }
}
</script>

<template>
  <div class="addresses">
    <van-nav-bar title="收货地址" left-arrow fixed placeholder @click-left="router.back()" />

    <header class="page-head">
      <p class="eyebrow">ADDRESS / 地址</p>
      <div class="head-row">
        <h1 class="page-title">收货地址</h1>
        <button class="add-btn" @click="openAdd">新增 +</button>
      </div>
    </header>

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <div v-else-if="!list.length" class="empty">
      <span class="empty-mark">⌂</span>
      <p class="empty-title">还没有收货地址</p>
      <p class="empty-sub">添加常用地址，结算时可直接选用。</p>
      <button class="ghost-btn" @click="openAdd">新增地址</button>
    </div>

    <div v-else class="list stagger">
      <van-swipe-cell v-for="(a, i) in list" :key="a.id" :style="{ '--i': i }">
        <div class="addr-card">
          <div class="line1">
            <span class="receiver">{{ a.receiver }}</span>
            <span class="phone">{{ a.phone }}</span>
            <span v-if="a.is_default" class="tag">默认</span>
          </div>
          <div class="detail">{{ a.detail }}</div>
          <div class="ops">
            <button v-if="!a.is_default" class="op" @click="onDefault(a)">设为默认</button>
            <button class="op" @click="openEdit(a)">编辑</button>
            <button class="op del" @click="onRemove(a)">删除</button>
          </div>
        </div>
      </van-swipe-cell>
    </div>

    <van-popup v-model:show="showForm" position="bottom" class="form-popup">
      <p class="f-eyebrow">ADDRESS / 地址</p>
      <div class="form-title">{{ editing ? '编辑地址' : '新增地址' }}</div>
      <van-form @submit="onSave">
        <van-cell-group inset>
          <van-field v-model="form.receiver" name="receiver" label="收货人" placeholder="请输入收货人姓名" maxlength="20" :rules="rules.receiver" />
          <van-field v-model="form.phone" name="phone" label="手机号" type="tel" placeholder="选填，11 位手机号" maxlength="11" :rules="rules.phone" />
          <van-field v-model="form.detail" name="detail" label="详细地址" type="textarea" rows="2" autosize placeholder="省市区 + 街道门牌号" maxlength="100" :rules="rules.detail" />
        </van-cell-group>
        <div class="default-row">
          <van-checkbox v-model="form.isDefault" shape="square" icon-size="16">设为默认地址</van-checkbox>
        </div>
        <div class="form-actions">
          <van-button block type="primary" native-type="submit" :loading="saving">保存地址</van-button>
        </div>
      </van-form>
    </van-popup>
  </div>
</template>

<style scoped>
.addresses {
  min-height: 100vh;
  background: var(--bg);
  padding-bottom: 32px;
}
.page-head {
  padding: 22px var(--gutter) 18px;
  border-bottom: 1px solid var(--border-1);
}
.eyebrow,
.f-eyebrow {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: .24em;
  color: var(--text-4);
}
.head-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 8px;
}
.page-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 400;
  color: var(--text-1);
}
.add-btn {
  border: 0;
  border-bottom: 1px solid var(--text-1);
  background: none;
  padding: 0 0 2px;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: .06em;
  color: var(--text-1);
  cursor: pointer;
}
.skeleton { margin: 16px var(--gutter); background: transparent; }

.list {
  margin: 0 var(--gutter);
}
.addr-card {
  padding: 20px 0;
  border-bottom: 1px solid var(--border-1);
}
.line1 {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.receiver {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
}
.phone {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: .04em;
  color: var(--text-3);
}
.tag {
  font-size: 9px;
  letter-spacing: .08em;
  color: var(--brand-deep);
  border: 1px solid var(--brand-soft);
  padding: 2px 6px;
  line-height: 1;
}
.detail {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  margin-top: 10px;
}
.ops {
  display: flex;
  justify-content: flex-end;
  gap: 18px;
  margin-top: 14px;
}
.op {
  border: 0;
  background: none;
  padding: 0;
  font-family: inherit;
  font-size: 11px;
  color: var(--text-3);
  cursor: pointer;
}
.op:active { color: var(--brand-deep); }
.op.del { color: var(--text-4); }

.form-popup {
  padding: 22px var(--gutter) calc(24px + env(safe-area-inset-bottom));
  background: var(--bg);
}
.form-title {
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 400;
  margin: 8px 0 18px;
  color: var(--text-1);
}
.default-row {
  padding: 16px 0 0;
  font-size: 12px;
}
.form-actions { margin-top: 24px; }

.empty {
  padding: 90px var(--gutter) 0;
  text-align: center;
}
.empty-mark {
  display: block;
  font-family: var(--font-display);
  font-size: 52px;
  line-height: 1;
  color: var(--brand);
}
.empty-title {
  margin: 22px 0 0;
  font-family: var(--font-display);
  font-size: 22px;
  color: var(--text-1);
}
.empty-sub {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-4);
}
.ghost-btn {
  height: 46px;
  padding: 0 30px;
  margin-top: 24px;
  border: 1px solid var(--border-2);
  background: transparent;
  color: var(--text-1);
  font-family: inherit;
  font-size: 12px;
  border-radius: 0;
  cursor: pointer;
}
</style>
