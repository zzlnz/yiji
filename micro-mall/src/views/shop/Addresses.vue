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
    <van-nav-bar title="收货地址" left-arrow fixed placeholder right-text="新增" @click-left="router.back()" @click-right="openAdd" />

    <van-skeleton v-if="loading" title :row="3" class="skeleton" />
    <PageState v-else-if="error" type="error" action-text="重试" @action="load" />
    <PageState v-else-if="!list.length" description="还没有收货地址" action-text="新增地址" @action="openAdd" />

    <div v-else class="list stagger">
      <van-swipe-cell v-for="(a, i) in list" :key="a.id" :style="{ '--i': i }">
        <div class="addr-card">
          <div class="line1">
            <span class="receiver">{{ a.receiver }}</span>
            <span class="phone">{{ a.phone }}</span>
            <van-tag v-if="a.is_default" type="danger" size="medium">默认</van-tag>
          </div>
          <div class="detail">{{ a.detail }}</div>
          <div class="ops">
            <span v-if="!a.is_default" class="op" @click="onDefault(a)">设为默认</span>
            <span class="op" @click="openEdit(a)">编辑</span>
          </div>
        </div>
        <template #right>
          <van-button square type="danger" text="删除" class="del-btn" @click="onRemove(a)" />
        </template>
      </van-swipe-cell>
    </div>

    <van-popup v-model:show="showForm" position="bottom" round class="form-popup">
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
          <van-button round block type="danger" native-type="submit" :loading="saving">保存</van-button>
        </div>
      </van-form>
    </van-popup>
  </div>
</template>

<style scoped>
.addresses {
  padding-bottom: 24px;
}
.skeleton {
  margin: 12px;
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 16px 12px;
}
.list {
  margin: 12px;
}
.addr-card {
  background: var(--surface);
  border-radius: var(--radius-md);
  padding: 14px 12px;
  margin-bottom: 10px;
}
.line1 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.receiver {
  font-size: 15px;
  font-weight: 600;
}
.phone {
  font-size: 13px;
  color: var(--text-3);
}
.detail {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
  margin-top: 6px;
}
.ops {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--fill-2);
}
.op {
  font-size: 12px;
  color: var(--text-3);
  cursor: pointer;
}
.op:active {
  color: var(--brand);
}
.del-btn {
  height: 100%;
}
.form-popup {
  padding-bottom: env(safe-area-inset-bottom);
}
.form-title {
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  padding: 16px 0 8px;
}
.default-row {
  padding: 12px 24px 0;
}
.form-actions {
  margin: 16px;
}
</style>
