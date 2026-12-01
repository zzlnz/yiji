<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const formRef = ref()
const form = reactive({ username: '', password: '' })
const loading = ref(false)

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

const onLogin = () => {
  if (loading.value) return
  formRef.value.validate(async valid => {
    if (!valid) return
    loading.value = true
    try {
      const data = await user.login(form, 'admin')
      ElMessage.success('登录成功')
      if (data.loginPlaceChanged) ElMessage.warning('检测到异地登录，请注意账号安全')
      router.replace(route.query.redirect || '/admin/dashboard')
    } catch (e) {
      ElMessage.error(e.message)
    } finally {
      loading.value = false
    }
  })
}

const onReset = () => formRef.value.resetFields()
</script>

<template>
  <div class="admin-login">
    <div class="login-card">
      <h2 class="login-title">“微商城”后台管理系统</h2>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="70px" size="large">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="请输入用户名" clearable />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            show-password
            @keyup.enter="onLogin"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="onLogin">登录</el-button>
          <el-button @click="onReset">重置</el-button>
        </el-form-item>
      </el-form>
      <p class="login-tip">演示账号：admin / 123456</p>
    </div>
  </div>
</template>

<style scoped>
.admin-login {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--admin-sidebar);
}
.login-card {
  width: 400px;
  max-width: calc(100vw - 32px);
  padding: 32px 28px 20px;
  background: var(--admin-surface);
  border-radius: var(--radius-md);
}
.login-title {
  margin: 0 0 28px;
  font-size: 20px;
  text-align: center;
  color: var(--admin-text-1);
}
.login-tip {
  margin: 8px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--admin-text-3);
}
</style>
