<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import EditorialIcon from '@/components/EditorialIcon.vue'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import PasswordStrength from '@/components/PasswordStrength.vue'
import { PASSWORD_TIP } from '@/utils/password'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const form = reactive({ username: '', password: '', confirm: '', nickname: '' })
const loading = ref(false)

const rules = {
  username: [
    { required: true, message: '请输入用户名' },
    { pattern: /^[\w\u4e00-\u9fa5]{3,20}$/, message: '用户名需为 3-20 位字母、数字、下划线或中文' }
  ],
  password: [
    { required: true, message: '请输入密码' },
    { pattern: /^.{6,20}$/, message: '密码需为 6-20 位' }
  ]
}

const confirmValidator = val => (val === form.password ? true : '两次输入的密码不一致')

const onSubmit = async () => {
  if (loading.value) return
  loading.value = true
  try {
    await user.register({ username: form.username.trim(), password: form.password, nickname: form.nickname.trim() })
    await cart.mergeIfNeeded()
    showToast('注册成功')
    router.replace(route.query.redirect || '/')
  } catch (e) {
    showToast(e.message)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page">
    <header class="auth-nav">
      <button type="button" class="auth-nav__back" aria-label="返回" @click="router.back()">
        <EditorialIcon name="arrow-left" :size="18" />
      </button>
      <span class="auth-nav__label">ACCOUNT / 账户</span>
      <span class="auth-nav__spacer" />
    </header>
    <div class="auth-body">
      <span class="eyebrow">CREATE ACCOUNT</span>
      <h1 class="auth-title font-display">创建账户</h1>
      <p class="auth-sub">注册后同步购物袋、收藏与订单记录。</p>
      <van-form @submit="onSubmit">
        <van-cell-group inset>
          <van-field v-model="form.username" name="username" label="用户名" placeholder="3-20 个字符" :rules="rules.username" />
          <van-field v-model="form.password" type="password" name="password" label="密码" placeholder="至少 6 位" :rules="rules.password" />
          <div class="pwd-extra">
            <PasswordStrength :value="form.password" />
            <p class="pwd-tip">{{ PASSWORD_TIP }}</p>
          </div>
          <van-field
            v-model="form.confirm"
            type="password"
            name="confirm"
            label="确认密码"
            placeholder="请再次输入密码"
            :rules="[{ required: true, message: '请再次输入密码' }, { validator: confirmValidator }]"
          />
          <van-field v-model="form.nickname" name="nickname" label="昵称" placeholder="选填，默认同用户名" />
        </van-cell-group>
        <div class="auth-actions">
          <button type="submit" class="auth-submit" :disabled="loading">
            <span>{{ loading ? '创建中…' : '注册并登录' }}</span>
            <EditorialIcon v-if="!loading" name="arrow-right" :size="15" />
          </button>
        </div>
      </van-form>
      <div class="auth-link">
        <span>已有账号？</span>
        <router-link to="/login">直接登录</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  background: var(--bg);
}
.auth-nav {
  display: flex;
  align-items: center;
  height: 52px;
  padding: 0 var(--gutter);
  border-bottom: 1px solid var(--border-1);
}
.auth-nav__back {
  display: inline-flex;
  align-items: center;
  border: 0;
  background: transparent;
  padding: 4px 0;
  color: var(--text-2);
  cursor: pointer;
}
.auth-nav__label {
  flex: 1;
  text-align: center;
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--text-4);
}
.auth-nav__spacer { width: 26px; }
.auth-body {
  padding: 40px var(--gutter) 32px;
  max-width: 420px;
  margin: 0 auto;
}
.auth-title {
  margin: 12px 0 0;
  font-size: 34px;
  font-weight: 300;
  line-height: 1.15;
  letter-spacing: -0.01em;
  color: var(--text-1);
}
.auth-sub {
  margin: 12px 0 30px;
  font-size: 11px;
  line-height: 1.7;
  letter-spacing: 0.02em;
  color: var(--text-4);
}
.auth-body :deep(.van-cell-group--inset) {
  border-top: 0;
  border-bottom: 0;
  background: transparent;
}
.auth-body :deep(.van-field) {
  padding: 16px 0;
  background: transparent;
  border-bottom: 1px solid var(--border-1);
}
.auth-body :deep(.van-field__label) {
  width: 64px;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--text-4);
}
.auth-body :deep(.van-field__control) {
  font-size: 14px;
  color: var(--text-1);
  letter-spacing: 0.02em;
}
.auth-body :deep(.van-field__control::placeholder) {
  color: var(--text-5);
}
.pwd-extra {
  padding: 10px 0;
  border-bottom: 1px solid var(--border-1);
}
.pwd-tip {
  margin: 6px 0 0;
  font-size: 10px;
  line-height: 1.6;
  color: var(--text-5);
}
.auth-actions {
  margin: 28px 0 0;
}
.auth-submit {
  width: 100%;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
  border: 0;
  background: var(--action-solid-bg);
  color: var(--action-solid-fg);
  font-family: inherit;
  font-size: 12px;
  letter-spacing: 0.2em;
  cursor: pointer;
}
.auth-submit:disabled { opacity: 0.6; cursor: wait; }
.auth-link {
  margin-top: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-4);
  letter-spacing: 0.02em;
}
.auth-link a {
  color: var(--text-1);
  text-decoration: none;
  border-bottom: 1px solid var(--text-1);
  padding-bottom: 2px;
}
</style>
