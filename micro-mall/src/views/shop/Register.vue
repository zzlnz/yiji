<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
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
    <van-nav-bar title="用户注册" left-arrow @click-left="router.back()" />
    <div class="auth-body">
      <h2 class="auth-title">注册微商城账号</h2>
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
          <van-button round block type="primary" native-type="submit" :loading="loading">
            注册并登录
          </van-button>
        </div>
      </van-form>
      <div class="auth-link">
        已有账号？<router-link to="/login">去登录</router-link>
      </div>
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
.pwd-extra { padding: 4px 16px 8px; }
.pwd-tip { margin: 2px 0 0; font-size: 11px; color: var(--text-5); }
</style>
