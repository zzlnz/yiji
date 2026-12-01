<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminCategories, getAdminProducts, addProduct, updateProduct, deleteProduct, uploadImage
} from '@/api/admin'
import { getProduct } from '@/api/shop'
import { formatPrice } from '@/utils/format'

const loading = ref(false)
const rows = ref([])
const categories = ref([])
const filter = reactive({ keyword: '', categoryId: null })

const categoryGroups = computed(() =>
  categories.value
    .filter(c => c.level === 1)
    .map(c => ({ ...c, children: categories.value.filter(x => x.parent_id === c.id) }))
)

const load = async () => {
  loading.value = true
  try {
    rows.value = await getAdminProducts({
      keyword: filter.keyword || undefined,
      categoryId: filter.categoryId || undefined
    })
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}

const resetFilter = () => {
  filter.keyword = ''
  filter.categoryId = null
  load()
}

onMounted(() => {
  getAdminCategories().then(data => { categories.value = data }).catch(() => {})
  load()
})

/* ---------- 新增 / 编辑 ---------- */
const dialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const emptyForm = () => ({
  id: null, name: '', categoryId: null, price: null, originalPrice: null,
  stock: 0, freight: 0, brand: '', specs: '', description: '',
  image: '', album: [], isNew: false, isHot: false
})
const form = reactive(emptyForm())

const openAdd = () => {
  isEdit.value = false
  Object.assign(form, emptyForm())
  dialogVisible.value = true
}

const openEdit = async row => {
  try {
    const detail = await getProduct(row.id)
    isEdit.value = true
    Object.assign(form, emptyForm(), {
      id: row.id,
      name: row.name,
      categoryId: row.category_id,
      price: Number(row.price),
      originalPrice: row.original_price != null ? Number(row.original_price) : null,
      stock: row.stock,
      freight: Number(row.freight),
      brand: row.brand,
      specs: row.specs,
      description: row.description || '',
      image: row.image,
      album: detail.album || [],
      isNew: !!row.is_new,
      isHot: !!row.is_hot
    })
    dialogVisible.value = true
  } catch (e) {
    ElMessage.error(e.message)
  }
}

const beforeUpload = file => {
  if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name)) {
    ElMessage.error('仅支持 jpg/jpeg/png/gif/webp 格式')
    return false
  }
  if (file.size > 500 * 1024) {
    ElMessage.error('图片不能超过 500KB')
    return false
  }
  return true
}

const uploadMain = async ({ file }) => {
  try {
    const data = await uploadImage(file)
    form.image = data.url
    ElMessage.success('主图上传成功')
  } catch (e) {
    ElMessage.error(e.message)
  }
}

const uploadAlbum = async ({ file }) => {
  try {
    const data = await uploadImage(file)
    form.album.push(data.url)
  } catch (e) {
    ElMessage.error(e.message)
  }
}

const removeAlbum = i => form.album.splice(i, 1)

const save = async () => {
  if (!form.name.trim()) return ElMessage.warning('请输入商品名称')
  if (!form.categoryId) return ElMessage.warning('请选择所属分类')
  if (form.price == null || form.price < 0) return ElMessage.warning('请输入正确的价格')
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      price: form.price,
      originalPrice: form.originalPrice,
      stock: form.stock,
      freight: form.freight,
      brand: form.brand,
      specs: form.specs,
      description: form.description,
      image: form.image,
      album: form.album,
      isNew: form.isNew,
      isHot: form.isHot
    }
    if (isEdit.value) await updateProduct(form.id, payload)
    else await addProduct(payload)
    ElMessage.success(isEdit.value ? '编辑成功' : '新增成功')
    dialogVisible.value = false
    load()
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    saving.value = false
  }
}

/* ---------- 删除 ---------- */
const remove = async row => {
  try {
    await ElMessageBox.confirm(`确定删除商品「${row.name}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteProduct(row.id)
    ElMessage.success('删除成功')
    load()
  } catch (e) {
    ElMessage.error(e.message)
  }
}
</script>

<template>
  <div class="page">
    <div class="toolbar">
      <div class="filters">
        <el-input
          v-model="filter.keyword"
          placeholder="商品名称关键词"
          clearable
          style="width: 200px"
          @keyup.enter="load"
          @clear="load"
        />
        <el-select v-model="filter.categoryId" placeholder="全部分类" clearable style="width: 180px" @change="load">
          <el-option-group v-for="g in categoryGroups" :key="g.id" :label="g.name">
            <el-option v-for="c in g.children" :key="c.id" :label="c.name" :value="c.id" />
          </el-option-group>
        </el-select>
        <el-button type="primary" @click="load">查询</el-button>
        <el-button @click="resetFilter">重置</el-button>
      </div>
      <el-button type="primary" @click="openAdd">新增商品</el-button>
    </div>

    <el-table v-loading="loading" :data="rows" border>
      <el-table-column prop="id" label="编号" width="70" />
      <el-table-column label="图片" width="80">
        <template #default="{ row }">
          <el-image
            v-if="row.image"
            :src="row.image"
            :preview-src-list="[row.image]"
            preview-teleported
            fit="cover"
            class="cell-img"
          />
          <span v-else class="no-image">无</span>
        </template>
      </el-table-column>
      <el-table-column prop="name" label="名称" min-width="160" show-overflow-tooltip />
      <el-table-column label="价格" width="100">
        <template #default="{ row }">{{ formatPrice(row.price) }}</template>
      </el-table-column>
      <el-table-column prop="category_name" label="分类" width="110" />
      <el-table-column prop="stock" label="库存" width="80" />
      <el-table-column prop="sales" label="销量" width="80" />
      <el-table-column prop="description" label="简介" min-width="180" show-overflow-tooltip />
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑商品' : '新增商品'" width="680px" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="商品名称" required>
          <el-input v-model="form.name" maxlength="100" placeholder="请输入商品名称" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="所属分类" required>
              <el-select v-model="form.categoryId" placeholder="请选择分类" style="width: 100%">
                <el-option-group v-for="g in categoryGroups" :key="g.id" :label="g.name">
                  <el-option v-for="c in g.children" :key="c.id" :label="c.name" :value="c.id" />
                </el-option-group>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="价格" required>
              <el-input-number v-model="form.price" :min="0" :precision="2" :step="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="划线原价">
              <el-input-number v-model="form.originalPrice" :min="0" :precision="2" :step="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="库存">
              <el-input-number v-model="form.stock" :min="0" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="运费">
              <el-input-number v-model="form.freight" :min="0" :precision="2" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="品牌">
              <el-input v-model="form.brand" maxlength="50" placeholder="如：小米" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="规格">
          <el-input v-model="form.specs" maxlength="255" placeholder="如：黑色 / 128G" />
        </el-form-item>
        <el-form-item label="商品简介">
          <el-input v-model="form.description" type="textarea" :rows="3" maxlength="500" placeholder="请输入商品简介" />
        </el-form-item>
        <el-form-item label="标记">
          <el-switch v-model="form.isNew" active-text="上新" style="margin-right: 24px" />
          <el-switch v-model="form.isHot" active-text="热销" />
        </el-form-item>
        <el-form-item label="主图">
          <div class="upload-row">
            <el-upload
              :show-file-list="false"
              :before-upload="beforeUpload"
              :http-request="uploadMain"
              accept=".jpg,.jpeg,.png,.gif,.webp"
            >
              <el-button>选择主图</el-button>
            </el-upload>
            <el-image v-if="form.image" :src="form.image" fit="cover" class="preview-img" />
            <el-button v-if="form.image" link type="danger" @click="form.image = ''">移除</el-button>
          </div>
          <div class="upload-tip">支持 jpg/jpeg/png/gif/webp，不超过 500KB</div>
        </el-form-item>
        <el-form-item label="相册">
          <div class="album-list">
            <div v-for="(url, i) in form.album" :key="url + i" class="album-item">
              <el-image :src="url" fit="cover" class="album-img" />
              <span class="album-remove" @click="removeAlbum(i)">✕</span>
            </div>
            <el-upload
              :show-file-list="false"
              multiple
              :before-upload="beforeUpload"
              :http-request="uploadAlbum"
              accept=".jpg,.jpeg,.png,.gif,.webp"
            >
              <div class="album-add">＋</div>
            </el-upload>
          </div>
          <div class="upload-tip">可上传多张，单张不超过 500KB</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}
.filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.cell-img {
  width: 44px;
  height: 44px;
  border-radius: 4px;
}
.no-image {
  color: #c0c4cc;
  font-size: 12px;
}
.upload-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.preview-img {
  width: 64px;
  height: 64px;
  border-radius: 4px;
}
.upload-tip {
  font-size: 12px;
  color: #909399;
  line-height: 1.6;
}
.album-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.album-item {
  position: relative;
  width: 72px;
  height: 72px;
}
.album-img {
  width: 72px;
  height: 72px;
  border-radius: 4px;
}
.album-remove {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #f56c6c;
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  cursor: pointer;
}
.album-add {
  width: 72px;
  height: 72px;
  border: 1px dashed #c0c4cc;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: #909399;
  cursor: pointer;
}
.album-add:hover {
  border-color: #409eff;
  color: #409eff;
}
</style>
