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
    <aside class="login-visual">
      <img src="/images/fashion/editorial/look-winter-layering.jpg" alt="" />
      <div class="visual-shade"></div>
      <div class="visual-copy">
        <span class="visual-mark">衣集 / STUDIO</span>
        <h1>后台，<br />把秩序留给日常。</h1>
        <p>商品、订单、内容与客服，一处处理。</p>
      </div>
    </aside>

    <main class="login-panel">
      <div class="login-inner">
        <div class="eyebrow">EDITORIAL COMMERCE / ADMIN</div>
        <h2 class="login-title">登录后台</h2>
        <p class="login-sub">仅限授权人员使用。登录行为会记录在操作日志中。</p>

        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large">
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
          <el-form-item class="login-actions">
            <el-button type="primary" :loading="loading" @click="onLogin">登录</el-button>
            <el-button @click="onReset">重置</el-button>
          </el-form-item>
        </el-form>

        <p class="login-tip">演示账号：admin / 123456</p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.admin-login {
  min-height: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(420px, 0.85fr);
  background: var(--admin-surface);
}
.login-visual {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: var(--admin-sidebar);
}
.login-visual img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.visual-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(20, 18, 14, 0.1) 30%, rgba(20, 18, 14, 0.72) 100%);
}
.visual-copy {
  position: absolute;
  left: 48px;
  right: 48px;
  bottom: 48px;
  color: #f4efe6;
}
.visual-mark {
  font-size: 10px;
  letter-spacing: 0.22em;
  color: rgba(244, 239, 230, 0.7);
}
.visual-copy h1 {
  margin: 18px 0 12px;
  font-family: var(--font-display);
  font-size: clamp(34px, 4vw, 58px);
  line-height: 1.18;
  font-weight: 500;
  letter-spacing: 0.01em;
}
.visual-copy p {
  margin: 0;
  color: rgba(244, 239, 230, 0.72);
  font-size: 13px;
}
.login-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
}
.login-inner {
  width: 100%;
  max-width: 360px;
}
.eyebrow {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--admin-text-2);
  margin-bottom: 18px;
}
.login-title {
  margin: 0 0 8px;
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 500;
  color: var(--admin-text-1);
}
.login-sub {
  margin: 0 0 28px;
  color: var(--admin-text-2);
  font-size: 13px;
  line-height: 1.7;
}
.login-actions :deep(.el-form-item__content) {
  gap: 10px;
}
.login-actions :deep(.el-button) {
  min-width: 84px;
}
.login-tip {
  margin: 24px 0 0;
  padding-top: 16px;
  border-top: 1px solid var(--admin-border);
  font-size: 12px;
  color: var(--admin-text-3);
}
@media (max-width: 767px) {
  .admin-login {
    grid-template-columns: 1fr;
    background: var(--admin-fill);
  }
  .login-visual {
    min-height: 190px;
    max-height: 190px;
  }
  .login-visual img { object-position: 50% 10%; }
  .visual-copy {
    left: 20px;
    right: 20px;
    bottom: 18px;
  }
  .visual-copy h1 {
    margin: 8px 0 0;
    font-size: 26px;
  }
  .visual-copy p { display: none; }
  .login-panel {
    align-items: flex-start;
    padding: 28px 20px;
  }
  .login-inner { max-width: none; }
}
</style>
