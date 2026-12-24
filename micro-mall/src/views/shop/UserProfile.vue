<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { updateProfile, updatePassword } from '@/api/auth'
import { uploadAvatar } from '@/api/shop'
import { useUserStore } from '@/stores/user'
import PasswordStrength from '@/components/PasswordStrength.vue'

const router = useRouter()
const user = useUserStore()

const form = reactive({ nickname: '', phone: '', avatar: '' })
const saving = ref(false)
const uploading = ref(false)
const fileRef = ref(null)

const showPwd = ref(false)
const pwdSaving = ref(false)
const pwd = reactive({ oldPassword: '', newPassword: '', confirm: '' })

const rules = {
  nickname: [{ required: true, message: '请填写昵称' }],
  phone: [{ validator: v => !v || /^1\d{10}$/.test(v) || '手机号格式不正确' }]
}
const pwdRules = {
  oldPassword: [{ required: true, message: '请输入旧密码' }],
  newPassword: [
    { required: true, message: '请输入新密码' },
    { pattern: /^.{6,20}$/, message: '新密码需为 6-20 位' }
  ],
  confirm: [
    { required: true, message: '请再次输入新密码' },
    { validator: v => v === pwd.newPassword || '两次输入的密码不一致' }
  ]
}

onMounted(async () => {
  try {
    await user.fetchProfile()
  } catch { /* 拉取失败用本地会话兜底 */ }
  Object.assign(form, {
    nickname: user.userInfo?.nickname || '',
    phone: user.userInfo?.phone || '',
    avatar: user.userInfo?.avatar || ''
  })
})

const pickFile = () => fileRef.value?.click()

const onFile = async e => {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  uploading.value = true
  try {
    const { url } = await uploadAvatar(file)
    form.avatar = url
    await saveProfile('头像已更新')
  } catch (err) {
    showToast(err.message)
  } finally {
    uploading.value = false
  }
}

const saveProfile = async (msg = '已保存') => {
  const data = await updateProfile({ nickname: form.nickname, phone: form.phone, avatar: form.avatar })
  user.setSession(user.token, { ...user.userInfo, ...data })
  showToast(msg)
}

const onSave = async () => {
  if (saving.value) return
  saving.value = true
  try {
    await saveProfile()
  } catch (e) {
    showToast(e.message)
  } finally {
    saving.value = false
  }
}

const openPwd = () => {
  Object.assign(pwd, { oldPassword: '', newPassword: '', confirm: '' })
  showPwd.value = true
}

const onPwdSave = async () => {
  if (pwdSaving.value) return
  pwdSaving.value = true
  try {
    await updatePassword({ oldPassword: pwd.oldPassword, newPassword: pwd.newPassword })
    showToast('密码已修改')
    showPwd.value = false
  } catch (e) {
    showToast(e.message)
  } finally {
    pwdSaving.value = false
  }
}
</script>

<template>
  <div class="profile-page">
    <van-nav-bar title="个人资料" left-arrow fixed placeholder @click-left="router.back()" />

    <div class="avatar-card" @click="pickFile">
      <img v-if="form.avatar" :src="form.avatar" class="avatar" alt="头像" />
      <div v-else class="avatar avatar-fallback">{{ (form.nickname || '用')[0] }}</div>
      <div class="avatar-tip">
        <van-loading v-if="uploading" size="14" />
        <span v-else>点击更换头像</span>
      </div>
      <input ref="fileRef" type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden @change="onFile" />
    </div>

    <van-form @submit="onSave">
      <van-cell-group inset class="card">
        <van-field v-model="form.nickname" name="nickname" label="昵称" placeholder="1-20 个字符" maxlength="20" :rules="rules.nickname" />
        <van-field v-model="form.phone" name="phone" label="手机号" type="tel" placeholder="选填，11 位手机号" maxlength="11" :rules="rules.phone" />
        <van-field :model-value="user.userInfo?.username" label="账号" readonly />
      </van-cell-group>
      <div class="actions">
        <van-button block type="primary" native-type="submit" :loading="saving">保存资料</van-button>
      </div>
    </van-form>

    <van-cell-group inset class="card">
      <van-cell title="修改密码" icon="lock" is-link @click="openPwd" />
    </van-cell-group>

    <van-popup v-model:show="showPwd" position="bottom" round class="pwd-popup">
      <div class="form-title">修改密码</div>
      <van-form @submit="onPwdSave">
        <van-cell-group inset>
          <van-field v-model="pwd.oldPassword" name="oldPassword" type="password" label="旧密码" placeholder="请输入旧密码" :rules="pwdRules.oldPassword" />
          <van-field v-model="pwd.newPassword" name="newPassword" type="password" label="新密码" placeholder="6-20 位" maxlength="20" :rules="pwdRules.newPassword" />
          <div class="pwd-strength-wrap"><PasswordStrength :value="pwd.newPassword" /></div>
          <van-field v-model="pwd.confirm" name="confirm" type="password" label="确认密码" placeholder="请再次输入新密码" maxlength="20" :rules="pwdRules.confirm" />
        </van-cell-group>
        <div class="actions">
          <van-button block type="primary" native-type="submit" :loading="pwdSaving">确认修改</van-button>
        </div>
      </van-form>
    </van-popup>
  </div>
</template>

<style scoped>
.profile-page {
  padding-bottom: 24px;
}
.avatar-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px 0 16px;
  cursor: pointer;
}
.avatar {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--fill-2);
  border: 1px solid var(--border-1);
}
.avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 400;
  color: var(--brand-deep);
  background: var(--brand-soft-2);
}
.avatar-tip {
  font-size: 12px;
  color: var(--text-4);
}
.card {
  margin-top: 12px;
}
.actions {
  margin: 16px;
}
.pwd-popup {
  padding-bottom: env(safe-area-inset-bottom);
}
.form-title {
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  padding: 16px 0 8px;
}
.pwd-strength-wrap { padding: 0 16px 4px; }
</style>
