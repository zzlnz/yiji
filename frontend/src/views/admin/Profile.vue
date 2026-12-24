<script setup>
import { reactive, ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { updateProfile, updatePassword } from '@/api/admin'
import { uploadAvatar } from '@/api/shop'

const user = useUserStore()

/* ---------- 基本信息 ---------- */
const baseForm = reactive({ username: '', nickname: '', avatar: '' })
const baseSaving = ref(false)

const resetBase = () => {
  baseForm.username = user.userInfo?.username || ''
  baseForm.nickname = user.userInfo?.nickname || ''
  baseForm.avatar = user.userInfo?.avatar || ''
}

onMounted(() => {
  resetBase()
  user.fetchProfile().then(resetBase).catch(() => {})
})

const beforeAvatar = file => {
  if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name)) {
    ElMessage.error('仅支持 jpg/jpeg/png/gif/webp 格式')
    return false
  }
  if (file.size > 2 * 1024 * 1024) {
    ElMessage.error('头像不能超过 2MB')
    return false
  }
  return true
}

const doUploadAvatar = async ({ file }) => {
  try {
    const data = await uploadAvatar(file)
    baseForm.avatar = data.url
    ElMessage.success('头像上传成功，提交后生效')
  } catch (e) {
    ElMessage.error(e.message)
  }
}

const saveBase = async () => {
  if (!baseForm.username.trim()) return ElMessage.warning('用户名不能为空')
  baseSaving.value = true
  try {
    await updateProfile({
      username: baseForm.username.trim(),
      nickname: baseForm.nickname,
      avatar: baseForm.avatar
    })
    await user.fetchProfile()
    ElMessage.success('个人信息保存成功')
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    baseSaving.value = false
  }
}

/* ---------- 修改密码 ---------- */
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const pwdSaving = ref(false)

const resetPwd = () => {
  pwdForm.oldPassword = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
}

const savePwd = async () => {
  if (!pwdForm.oldPassword || !pwdForm.newPassword) return ElMessage.warning('请填写原密码和新密码')
  if (pwdForm.newPassword.length < 6) return ElMessage.warning('新密码至少 6 位')
  if (pwdForm.newPassword !== pwdForm.confirmPassword) return ElMessage.warning('两次输入的新密码不一致')
  pwdSaving.value = true
  try {
    await updatePassword({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword })
    ElMessage.success('密码修改成功')
    resetPwd()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    pwdSaving.value = false
  }
}
</script>

<template>
  <div class="page">
    <el-row :gutter="16">
      <el-col :xs="24" :md="12">
        <el-card shadow="never" header="基本信息">
          <el-form label-width="90px">
            <el-form-item label="头像">
              <div class="avatar-row">
                <el-avatar :size="80" :src="baseForm.avatar || undefined">
                  {{ (baseForm.nickname || baseForm.username || '管')[0] }}
                </el-avatar>
                <div class="avatar-actions">
                  <el-upload
                    :show-file-list="false"
                    :before-upload="beforeAvatar"
                    :http-request="doUploadAvatar"
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                  >
                    <el-button>上传头像</el-button>
                  </el-upload>
                  <div class="upload-tip">限 1 个文件，不超过 2MB，支持 jpg/jpeg/png/gif/webp</div>
                </div>
              </div>
            </el-form-item>
            <el-form-item label="用户名" required>
              <el-input v-model="baseForm.username" maxlength="50" placeholder="请输入用户名" />
            </el-form-item>
            <el-form-item label="昵称">
              <el-input v-model="baseForm.nickname" maxlength="50" placeholder="请输入昵称" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="baseSaving" @click="saveBase">提交</el-button>
              <el-button @click="resetBase">重置</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>

      <el-col :xs="24" :md="12">
        <el-card shadow="never" header="修改密码">
          <el-form label-width="90px">
            <el-form-item label="原密码" required>
              <el-input v-model="pwdForm.oldPassword" type="password" show-password placeholder="请输入原密码" />
            </el-form-item>
            <el-form-item label="新密码" required>
              <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="至少 6 位" />
            </el-form-item>
            <el-form-item label="确认密码" required>
              <el-input v-model="pwdForm.confirmPassword" type="password" show-password placeholder="再次输入新密码" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="pwdSaving" @click="savePwd">提交</el-button>
              <el-button @click="resetPwd">重置</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.avatar-row {
  display: flex;
  align-items: center;
  gap: 16px;
}
.avatar-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.upload-tip {
  font-size: 12px;
  color: var(--admin-text-2);
  line-height: 1.6;
}
.el-col {
  margin-bottom: 16px;
}
</style>
