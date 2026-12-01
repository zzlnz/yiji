<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const form = reactive({ username: '', password: '' })
const loading = ref(false)

const onSubmit = async () => {
  if (loading.value) return
  loading.value = true
  try {
    const data = await user.login({ username: form.username.trim(), password: form.password }, 'user')
    await cart.mergeIfNeeded()
    showToast(data.loginPlaceChanged ? '登录成功，检测到异地登录，请注意账号安全' : '登录成功')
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
    <van-nav-bar title="用户登录" left-arrow @click-left="router.back()" />
    <div class="auth-body">
      <h2 class="auth-title">欢迎登录微商城</h2>
      <van-form @submit="onSubmit">
        <van-cell-group inset>
          <van-field
            v-model="form.username"
            name="username"
            label="用户名"
            placeholder="请输入用户名"
            :rules="[{ required: true, message: '请输入用户名' }]"
          />
          <van-field
            v-model="form.password"
            type="password"
            name="password"
            label="密码"
            placeholder="请输入密码"
            :rules="[{ required: true, message: '请输入密码' }]"
          />
        </van-cell-group>
        <div class="auth-actions">
          <van-button round block type="primary" native-type="submit" :loading="loading">
            登录
          </van-button>
        </div>
      </van-form>
      <div class="auth-link">
        还没有账号？<router-link to="/register">立即注册</router-link>
      </div>
      <p class="auth-tip">演示账号：test / 123456</p>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  min-height: 100%;
  background: var(--fill-1);
}
.auth-body {
  padding: 32px 16px;
}
.auth-title {
  margin: 0 0 24px;
  font-size: 22px;
  text-align: center;
}
.auth-actions {
  margin: 24px 16px 0;
}
.auth-link {
  margin-top: 16px;
  text-align: center;
  font-size: 14px;
  color: var(--text-3);
}
.auth-link a {
  color: var(--info);
  text-decoration: none;
}
.auth-tip {
  margin-top: 32px;
  text-align: center;
  font-size: 12px;
  color: var(--text-5);
}
</style>
