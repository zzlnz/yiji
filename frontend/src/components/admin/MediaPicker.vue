<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getAdminMedia, uploadImage } from '@/api/admin'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '选择图片' },
  multiple: { type: Boolean, default: false },
  initial: { type: [String, Array], default: '' }
})
const emit = defineEmits(['update:modelValue', 'confirm'])

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const RECENT_KEY = 'admin-recent-media'
const tab = ref('library')
const q = ref('')
const folder = ref('')
const sort = ref('recent')
const loading = ref(false)
const uploading = ref(false)
const items = ref([])
const recent = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = 60
const folders = ref([])
const selected = ref([])
const fileInput = ref(null)

const readRecent = () => {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    recent.value = Array.isArray(list) ? list : []
  } catch { recent.value = [] }
}
const rememberRecent = list => {
  const map = new Map()
  for (const item of [...list, ...recent.value]) {
    if (item?.url && !map.has(item.url)) map.set(item.url, item)
  }
  recent.value = [...map.values()].slice(0, 24)
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent.value))
}

const normalizeInitial = () => {
  const raw = props.initial
  return (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(Boolean)
}

const load = async (reset = true) => {
  if (reset) { page.value = 1; items.value = [] }
  loading.value = true
  try {
    const data = await getAdminMedia({
      q: q.value.trim() || undefined,
      folder: folder.value || undefined,
      sort: sort.value,
      page: page.value,
      pageSize
    })
    items.value = reset ? (data.list || []) : [...items.value, ...(data.list || [])]
    total.value = data.total || 0
    if (reset) folders.value = data.folders || []
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}
const loadMore = () => {
  if (items.value.length >= total.value || loading.value) return
  page.value += 1
  load(false)
}

const onOpen = () => {
  selected.value = normalizeInitial()
  readRecent()
  tab.value = 'library'
  load(true)
}

const shownItems = computed(() => (tab.value === 'recent' ? recent.value : items.value))
const isSelected = url => selected.value.includes(url)

const toggle = item => {
  const url = item.url
  if (props.multiple) {
    selected.value = isSelected(url) ? selected.value.filter(x => x !== url) : [...selected.value, url]
  } else {
    selected.value = isSelected(url) ? [] : [url]
  }
}
const removeSelected = url => { selected.value = selected.value.filter(x => x !== url) }

const onFiles = async event => {
  const files = [...(event.target.files || [])]
  event.target.value = ''
  if (!files.length) return
  uploading.value = true
  try {
    for (const original of files) {
      if (!/\.(jpe?g|png|gif|webp)$/i.test(original.name)) {
        ElMessage.warning(`${original.name} 格式不支持`)
        continue
      }
      const file = await compressImage(original)
      if (file.size > 500 * 1024) {
        ElMessage.warning(`${original.name} 压缩后仍超过 500KB，已跳过`)
        continue
      }
      const data = await uploadImage(file)
      const entry = {
        url: data.url,
        name: file.name,
        width: 0,
        height: 0,
        size: file.size,
        folder: '根目录',
        source: 'uploads',
        mtime: new Date().toISOString()
      }
      items.value = [entry, ...items.value]
      total.value += 1
      rememberRecent([entry])
      if (props.multiple) selected.value = [...selected.value, entry.url]
      else selected.value = [entry.url]
      ElMessage.success(`${original.name} 上传成功`)
    }
  } catch (e) {
    ElMessage.error(e.message || '上传失败')
  } finally {
    uploading.value = false
  }
}

const compressImage = file => new Promise((resolve, reject) => {
  if (file.size <= 480 * 1024 || file.type === 'image/gif') return resolve(file)
  const reader = new FileReader()
  reader.onerror = reject
  reader.onload = () => {
    const img = new Image()
    img.onerror = reject
    img.onload = () => {
      const max = 1600
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      let quality = 0.86
      const make = () => canvas.toBlob(blob => {
        if (!blob) return reject(new Error('图片压缩失败'))
        if (blob.size > 480 * 1024 && quality > 0.55) {
          quality -= 0.08
          make()
          return
        }
        const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
        resolve(new File([blob], name, { type: 'image/jpeg' }))
      }, 'image/jpeg', quality)
      make()
    }
    img.src = reader.result
  }
  reader.readAsDataURL(file)
})

const selectAndConfirm = item => {
  if (props.multiple) {
    if (!selected.value.includes(item.url)) selected.value.push(item.url)
  } else {
    selected.value = [item.url]
  }
  confirm()
}

const confirm = () => {
  const pool = [...items.value, ...recent.value]
  const allPicked = selected.value.map(url => pool.find(x => x.url === url) || { url })
  if (!allPicked.length) return ElMessage.warning('请先选择图片')
  rememberRecent(allPicked)
  emit('confirm', props.multiple ? allPicked.map(x => x.url) : allPicked[0].url)
  visible.value = false
}

const sizeText = size => {
  if (!size) return '—'
  if (size < 1024) return `${size}B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)}KB`
  return `${(size / 1024 / 1024).toFixed(1)}MB`
}

watch(() => props.modelValue, v => { if (v) onOpen() })
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="title"
    width="min(920px, 94vw)"
    top="6vh"
    append-to-body
    destroy-on-close
    class="media-picker-dialog"
  >
    <div class="media-picker">
      <div class="picker-top">
        <div class="picker-tabs">
          <button type="button" :class="{ on: tab === 'library' }" @click="tab = 'library'">素材库</button>
          <button type="button" :class="{ on: tab === 'recent' }" @click="tab = 'recent'">最近使用</button>
        </div>
        <div class="picker-actions">
          <el-input v-model="q" placeholder="搜索文件名 / 目录" clearable style="width: 200px" @keyup.enter="load(true)" @clear="load(true)" />
          <el-select v-model="folder" placeholder="全部目录" clearable style="width: 160px" popper-class="media-folder-popper" @change="load(true)">
            <el-option v-for="f in folders" :key="f.value" :label="f.label" :value="f.value">
              <span>{{ f.label }}</span>
              <span class="folder-count">{{ f.count }}</span>
            </el-option>
          </el-select>
          <el-select v-model="sort" style="width: 104px" @change="load(true)">
            <el-option label="最近更新" value="recent" />
            <el-option label="文件名" value="name" />
          </el-select>
          <el-button :loading="uploading" @click="fileInput?.click()">上传新图</el-button>
          <input ref="fileInput" type="file" accept=".jpg,.jpeg,.png,.gif,.webp" multiple hidden @change="onFiles" />
        </div>
      </div>

      <div class="picker-hint">
        <span>图片会按原比例展示，建议使用 3:4 竖图；单张不超过 500KB。</span>
        <span v-if="tab === 'library'">共 {{ total }} 张</span>
      </div>

      <div v-if="selected.length" class="picked-strip">
        <span class="picked-label">{{ props.multiple ? '已选' : '当前' }}</span>
        <div class="picked-thumbs">
          <div v-for="url in selected" :key="url" class="picked-thumb">
            <el-image :src="url" fit="cover" />
            <button type="button" aria-label="移除" @click="removeSelected(url)">×</button>
          </div>
        </div>
        <span class="picked-tip">{{ props.multiple ? '可继续在下方多选' : '点选下方图片替换' }}</span>
      </div>

      <div v-if="loading && !shownItems.length" class="picker-state">正在读取图库…</div>
      <div v-else-if="!shownItems.length" class="picker-state">
        {{ tab === 'recent' ? '还没有最近使用的图片' : '没有匹配的图片' }}
      </div>
      <div v-else class="media-grid" :class="{ 'has-picked': selected.length }">
        <div
          v-for="(item, index) in shownItems"
          :key="item.url"
          class="media-item"
          :class="{ selected: isSelected(item.url) }"
          role="button"
          tabindex="0"
          @click="toggle(item)"
          @dblclick="selectAndConfirm(item)"
        >
          <div class="media-thumb">
            <el-image :src="item.url" fit="cover" :loading="index < 12 ? 'eager' : 'lazy'" />
            <span v-if="isSelected(item.url)" class="media-check">✓</span>
            <span class="media-size">{{ item.width && item.height ? `${item.width}×${item.height}` : sizeText(item.size) }}</span>
          </div>
          <div class="media-meta">
            <b :title="item.name">{{ item.name }}</b>
            <small>{{ item.source === 'uploads' ? '上传' : item.folder }} · {{ sizeText(item.size) }}</small>
          </div>
        </div>
      </div>

      <div v-if="tab === 'library' && items.length < total" class="picker-more">
        <el-button :loading="loading" @click="loadMore">加载更多（{{ items.length }}/{{ total }}）</el-button>
      </div>
    </div>

    <template #footer>
      <div class="picker-footer">
        <span>已选 <b>{{ selected.length }}</b> 张</span>
        <div>
          <el-button @click="visible = false">取消</el-button>
          <el-button type="primary" :disabled="!selected.length" @click="confirm">使用选中图片</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.media-picker { min-height: 280px; }
.picker-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.picker-tabs { display: flex; gap: 18px; border-bottom: 1px solid var(--admin-border); height: 36px; }
.picker-tabs button {
  border: none;
  background: transparent;
  padding: 0 0 10px;
  font-size: 13px;
  color: var(--admin-text-2);
  cursor: pointer;
  border-bottom: 2px solid transparent;
}
.picker-tabs button.on { color: var(--admin-text-1); border-bottom-color: var(--admin-primary); }
.picker-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.picker-hint { display: flex; justify-content: space-between; gap: 12px; margin: 12px 0; color: var(--admin-text-3); font-size: 11px; }
.picker-state { padding: 56px 0; text-align: center; color: var(--admin-text-2); font-size: 13px; }
.picked-strip { display: flex; align-items: center; gap: 8px; padding: 7px 10px; margin-bottom: 10px; background: var(--admin-fill); border: 1px solid var(--admin-border); }
.picked-label { flex-shrink: 0; font-size: 10px; letter-spacing: 0.08em; color: var(--admin-text-3); }
.picked-thumbs { display: flex; gap: 5px; overflow-x: auto; scrollbar-width: none; }
.picked-thumbs::-webkit-scrollbar { display: none; }
.picked-thumb { position: relative; width: 34px; height: 44px; flex-shrink: 0; border: 1px solid var(--admin-border); background: var(--admin-surface); }
.picked-thumb :deep(img) { width: 100%; height: 100%; object-fit: cover; }
.picked-thumb button { position: absolute; top: -5px; right: -5px; width: 14px; height: 14px; border: none; border-radius: 50%; background: var(--admin-danger); color: #fff; font-size: 10px; line-height: 14px; padding: 0; cursor: pointer; }
.picked-tip { margin-left: auto; flex-shrink: 0; font-size: 10px; color: var(--admin-text-3); }
.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  gap: 12px;
  max-height: 52vh;
  overflow-y: auto;
  padding: 2px;
}
.media-grid.has-picked { max-height: 46vh; }
.media-item {
  min-width: 0;
  cursor: pointer;
  border: 1px solid var(--admin-border);
  background: var(--admin-surface);
  padding: 5px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.media-item:hover { border-color: var(--admin-primary); }
.media-item.selected { border-color: var(--admin-primary); box-shadow: 0 0 0 1px var(--admin-primary) inset; }
.media-thumb {
  position: relative;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: var(--admin-fill);
}
.media-thumb :deep(img) { width: 100%; height: 100%; object-fit: cover; }
.media-check {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--admin-primary);
  color: var(--admin-on-primary);
  font-size: 12px;
  line-height: 20px;
  text-align: center;
}
.media-size {
  position: absolute;
  left: 6px;
  bottom: 6px;
  padding: 1px 5px;
  background: rgba(21, 18, 14, 0.58);
  color: #fff;
  font-size: 9px;
  font-variant-numeric: tabular-nums;
}
.media-meta { padding: 7px 2px 3px; min-width: 0; }
.media-meta b {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--admin-text-1);
  font-size: 11px;
  font-weight: 500;
}
.media-meta small { display: block; margin-top: 2px; color: var(--admin-text-3); font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.picker-more { display: flex; justify-content: center; padding: 12px 0 0; }
.picker-footer { display: flex; align-items: center; justify-content: space-between; width: 100%; color: var(--admin-text-2); font-size: 12px; }
.picker-footer b { color: var(--admin-primary); font-weight: 500; }
@media (max-width: 767px) {
  .media-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); max-height: 52vh; }
  .picker-actions { width: 100%; }
  .picker-actions :deep(.el-input) { width: 100% !important; }
  .picker-actions :deep(.el-select) { flex: 1; width: auto !important; }
  .picker-hint span:first-child { display: none; }
}
</style>

<style>
.media-folder-popper .el-select-dropdown__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.media-folder-popper .folder-count {
  color: var(--admin-muted, #8a8177);
  font-size: 12px;
}
</style>
