<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminCategories, getAdminProducts, getAdminProduct, addProduct, updateProduct, deleteProduct, batchProducts, checkMedia
} from '@/api/admin'
import MediaPicker from '@/components/admin/MediaPicker.vue'
import { formatPrice, formatSku } from '@/utils/format'

const route = useRoute()
const loading = ref(false)
const rows = ref([])
const categories = ref([])
const filter = reactive({ keyword: '', categoryId: null, onSale: '' })
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const selection = ref([])
const sortState = ref('')

const categoryGroups = computed(() =>
  categories.value
    .filter(c => c.level === 1)
    .map(c => ({ ...c, children: categories.value.filter(x => x.parent_id === c.id) }))
)

const load = async () => {
  loading.value = true
  try {
    const params = {
      keyword: filter.keyword || undefined,
      categoryId: filter.categoryId || undefined,
      onSale: filter.onSale === '' ? undefined : filter.onSale,
      sort: sortState.value || undefined,
      page: page.value,
      pageSize: pageSize.value
    }
    const data = await getAdminProducts(params)
    // 当前页被删空时回退到最后一个有效页
    if (!data.list.length && data.total > 0 && page.value > 1) {
      page.value = Math.max(1, Math.ceil(data.total / pageSize.value))
      const retry = await getAdminProducts({ ...params, page: page.value })
      rows.value = retry.list
      total.value = retry.total
    } else {
      rows.value = data.list
      total.value = data.total
    }
  } catch (e) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}

const search = () => {
  page.value = 1
  load()
}

const resetFilter = () => {
  filter.keyword = ''
  filter.categoryId = null
  filter.onSale = ''
  search()
}

const onSizeChange = () => {
  page.value = 1
  load()
}

const onSortChange = ({ prop, order }) => {
  sortState.value = order ? `${prop}_${order === 'ascending' ? 'asc' : 'desc'}` : ''
  search()
}

onMounted(() => {
  getAdminCategories().then(data => { categories.value = data }).catch(() => {})
  if (route.query.categoryId) filter.categoryId = Number(route.query.categoryId)
  load()
})

/* ---------- 新增 / 编辑 ---------- */
const dialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const emptyForm = () => ({
  id: null, name: '', categoryId: null, price: null, originalPrice: null,
  stock: 0, freight: 0, brand: '', specs: '', description: '',
  videoUrl: '', richDetail: '',
  image: '', album: [], isNew: false, isHot: false,
  multiSpec: false, specGroups: [], skus: []
})
const form = reactive(emptyForm())
const specInputs = reactive({})
const resetSpecInputs = () => {
  Object.keys(specInputs).forEach(k => delete specInputs[k])
}

/* ---------- 多规格 SKU ---------- */
// 把规格组合归一化为可比较的 key
const specKey = specs => {
  try {
    const arr = typeof specs === 'string' ? JSON.parse(specs) : specs
    return JSON.stringify((arr || []).slice().sort((a, b) => a.name.localeCompare(b.name)))
  } catch {
    return String(specs)
  }
}

// 根据规格组的笛卡尔积重建 SKU 列表，保留已编辑的价格/库存/图片/ID
const rebuildSkus = () => {
  const groups = (form.specGroups || []).filter(g => g.name && g.values?.length)
  if (!groups.length) { form.skus = []; return }
  const combos = groups.reduce(
    (acc, g) => acc.flatMap(a => g.values.map(v => [...a, { name: g.name, value: v }])),
    [[]]
  )
  const exist = {}
  ;(form.skus || []).forEach(s => { exist[specKey(s.specs)] = s })
  form.skus = combos.map(combo => {
    const specs = JSON.stringify(combo)
    const old = exist[specKey(specs)]
    return {
      id: old?.id,
      specs,
      price: old?.price != null ? old.price : form.price,
      stock: old?.stock != null ? old.stock : 0,
      image: old?.image || '',
      status: old?.status ?? 1
    }
  })
}

watch(() => form.specGroups, rebuildSkus, { deep: true })

const addSpecGroup = () => {
  form.specGroups.push({ name: '', values: [] })
}
const removeSpecGroup = i => {
  form.specGroups.splice(i, 1)
  resetSpecInputs()
}
const addSpecValue = (group, gi) => {
  const v = (specInputs[gi] || '').trim()
  specInputs[gi] = ''
  if (!v || group.values.includes(v)) return
  group.values.push(v)
  // 通过重新赋值触发 watch（直接 push 已能被 deep 捕获，这里保险地整体重写）
  form.specGroups = [...form.specGroups]
}
const removeSpecValue = (group, i) => {
  group.values.splice(i, 1)
  form.specGroups = [...form.specGroups]
}
const toggleMultiSpec = val => {
  if (val) {
    // 开启：若当前 specs 是可解析的规格组则复用，否则给一个空组便于编辑
    try {
      const arr = JSON.parse(form.specs)
      if (Array.isArray(arr) && arr.every(g => g.name && Array.isArray(g.values))) {
        form.specGroups = arr
        return
      }
    } catch { /* 非 JSON，忽略 */ }
    form.specGroups = [{ name: '', values: [] }]
  } else {
    form.specGroups = []
    form.skus = []
  }
}

const openAdd = () => {
  isEdit.value = false
  Object.assign(form, emptyForm())
  resetSpecInputs()
  dialogVisible.value = true
}

const openEdit = async row => {
  try {
    const detail = await getAdminProduct(row.id)
    const specGroups = detail.specGroups || null
    isEdit.value = true
    resetSpecInputs()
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
      videoUrl: detail.video_url || '',
      richDetail: detail.rich_detail || '',
      image: row.image,
      album: detail.album || [],
      isNew: !!row.is_new,
      isHot: !!row.is_hot,
      multiSpec: !!specGroups,
      specGroups: specGroups ? specGroups.map(g => ({ name: g.name, values: [...g.values] })) : [],
      skus: (detail.skus || []).map(s => ({
        id: s.id, specs: s.specs, price: Number(s.price), stock: s.stock, image: s.image || '', status: s.status
      }))
    })
    // 已有规格组时以现有 SKU 为准，不再按空规格重建
    if (specGroups && detail.skus?.length) {
      form.skus = (detail.skus || []).map(s => ({
        id: s.id, specs: s.specs, price: Number(s.price), stock: s.stock, image: s.image || '', status: s.status
      }))
    }
    dialogVisible.value = true
  } catch (e) {
    ElMessage.error(e.message)
  }
}

/* ---------- 媒体库选图 ---------- */
const mediaVisible = ref(false)
const mediaMode = ref('main')
const mediaSkuIndex = ref(-1)
const mediaInitial = computed(() => {
  if (mediaMode.value === 'main') return form.image
  if (mediaMode.value === 'album') return form.album
  return form.skus[mediaSkuIndex.value]?.image || ''
})
const mediaTitle = computed(() => {
  if (mediaMode.value === 'main') return '选择商品主图'
  if (mediaMode.value === 'album') return '管理商品相册'
  return `选择 SKU 图片${form.skus[mediaSkuIndex.value] ? ` · ${formatSku(form.skus[mediaSkuIndex.value].specs)}` : ''}`
})
const openMedia = (mode, index = -1) => {
  mediaMode.value = mode
  mediaSkuIndex.value = index
  mediaVisible.value = true
}
const onMediaConfirm = urls => {
  if (mediaMode.value === 'main') {
    form.image = Array.isArray(urls) ? urls[0] : urls
  } else if (mediaMode.value === 'album') {
    form.album = Array.isArray(urls) ? [...new Set(urls)] : [urls]
  } else if (mediaSkuIndex.value >= 0 && form.skus[mediaSkuIndex.value]) {
    form.skus[mediaSkuIndex.value].image = Array.isArray(urls) ? urls[0] : urls
  }
}

const removeAlbum = i => form.album.splice(i, 1)
const setAlbumCover = i => {
  const url = form.album[i]
  if (!url) return
  // 第一张相册图也应能同步为主图；只有非首图才需要调整相册顺序
  if (i > 0) {
    form.album.splice(i, 1)
    form.album.unshift(url)
  }
  form.image = url
  ElMessage.success('已设为商品封面')
}
const albumDragIndex = ref(-1)
const onAlbumDragStart = i => { albumDragIndex.value = i }
const onAlbumDrop = i => {
  const from = albumDragIndex.value
  albumDragIndex.value = -1
  if (from < 0 || from === i) return
  const [url] = form.album.splice(from, 1)
  form.album.splice(i, 0, url)
}

const save = async () => {
  if (!form.name.trim()) return ElMessage.warning('请输入商品名称')
  if (!form.categoryId) return ElMessage.warning('请选择所属分类')
  if (form.multiSpec) {
    if (!form.specGroups.length) return ElMessage.warning('请至少添加一个规格组')
    for (const g of form.specGroups) {
      if (!g.name.trim()) return ElMessage.warning('请填写规格组名称')
      if (!g.values.length) return ElMessage.warning(`规格组「${g.name}」请至少添加一个规格值`)
    }
    if (!form.skus.length) return ElMessage.warning('未生成 SKU，请检查规格组')
    for (const s of form.skus) {
      if (s.price == null || !Number.isFinite(Number(s.price)) || Number(s.price) < 0) {
        return ElMessage.warning(`请填写「${formatSku(s.specs)}」的正确价格`)
      }
      if (s.stock == null || !Number.isFinite(Number(s.stock)) || Number(s.stock) < 0) {
        return ElMessage.warning(`请填写「${formatSku(s.specs)}」的正确库存`)
      }
    }
  } else if (form.price == null || form.price < 0) {
    return ElMessage.warning('请输入正确的价格')
  }
  const imageUrls = [...new Set([
    form.image,
    ...(form.album || []),
    ...(form.skus || []).map(k => k.image)
  ].filter(Boolean))]
  const localUrls = imageUrls.filter(url => String(url).startsWith('/images/') || String(url).startsWith('/uploads/'))
  if (localUrls.length) {
    try {
      const { missing } = await checkMedia(localUrls)
      if (missing?.length) return ElMessage.warning(`有 ${missing.length} 张图片已失效，请重新选择`)
    } catch {
      // 校验服务异常时不阻断保存，后端仍会保存 URL
    }
  }
  saving.value = true
  try {
    const cleanSpecGroups = form.specGroups.map(g => ({ name: g.name.trim(), values: [...g.values] }))
    const activeSkus = form.skus.filter(s => s.status !== 0)
    const pricePool = activeSkus.length ? activeSkus : form.skus
    const derivedPrice = form.multiSpec && pricePool.length
      ? Math.min(...pricePool.map(s => Number(s.price) || 0))
      : form.price
    const derivedStock = form.multiSpec
      ? activeSkus.reduce((sum, s) => sum + (Number(s.stock) || 0), 0)
      : form.stock
    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      price: derivedPrice,
      originalPrice: form.originalPrice,
      stock: derivedStock,
      freight: form.freight,
      brand: form.brand,
      specs: form.multiSpec ? JSON.stringify(cleanSpecGroups) : form.specs,
      description: form.description,
      videoUrl: form.videoUrl,
      richDetail: form.richDetail,
      image: form.image,
      album: form.album,
      isNew: form.isNew,
      isHot: form.isHot,
      skus: form.multiSpec
        ? form.skus.map(k => ({ id: k.id, specs: k.specs, price: k.price, stock: k.stock, image: k.image, status: k.status }))
        : []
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

/* ---------- 批量操作 / 上下架 ---------- */
const onSelectionChange = val => { selection.value = val }

const toggleSale = async (row, val) => {
  try {
    await batchProducts({ ids: [row.id], action: val ? 'onSale' : 'offSale' })
    row.is_on_sale = val ? 1 : 0
    ElMessage.success(val ? '已上架' : '已下架')
  } catch (e) {
    ElMessage.error(e.message)
  }
}

const batchAction = async action => {
  const ids = selection.value.map(r => r.id)
  if (!ids.length) return
  if (action === 'delete') {
    try {
      await ElMessageBox.confirm(`确定删除选中的 ${ids.length} 件商品吗？`, '批量删除', {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
  }
  try {
    await batchProducts({ ids, action })
    ElMessage.success(action === 'delete' ? '批量删除成功' : action === 'onSale' ? '批量上架成功' : '批量下架成功')
    selection.value = []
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
          @keyup.enter="search"
          @clear="search"
        />
        <el-select v-model="filter.categoryId" placeholder="全部分类" clearable style="width: 180px" @change="search">
          <el-option-group v-for="g in categoryGroups" :key="g.id" :label="g.name">
            <el-option :label="`${g.name} · 全部`" :value="g.id" />
            <el-option v-for="c in g.children" :key="c.id" :label="c.name" :value="c.id" />
          </el-option-group>
        </el-select>
        <el-select v-model="filter.onSale" placeholder="全部状态" clearable style="width: 130px" @change="search">
          <el-option label="销售中" value="1" />
          <el-option label="已下架" value="0" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="resetFilter">重置</el-button>
      </div>
      <el-button type="primary" @click="openAdd">新增商品</el-button>
    </div>

    <div v-if="selection.length" class="batch-bar">
      <span>已选 {{ selection.length }} 项</span>
      <el-button size="small" type="success" plain @click="batchAction('onSale')">批量上架</el-button>
      <el-button size="small" type="warning" plain @click="batchAction('offSale')">批量下架</el-button>
      <el-button size="small" type="danger" plain @click="batchAction('delete')">批量删除</el-button>
    </div>

    <el-table v-loading="loading" :data="rows" border @selection-change="onSelectionChange" @sort-change="onSortChange">
      <el-table-column type="selection" width="45" />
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
      <el-table-column prop="price" label="价格" width="110" sortable="custom">
        <template #default="{ row }">{{ formatPrice(row.price) }}</template>
      </el-table-column>
      <el-table-column prop="category_name" label="分类" width="110" />
      <el-table-column prop="stock" label="库存" width="100" sortable="custom" />
      <el-table-column prop="sales" label="销量" width="100" sortable="custom" />
      <el-table-column label="上架" width="80">
        <template #default="{ row }">
          <el-switch
            :model-value="!!row.is_on_sale"
            size="small"
            @change="val => toggleSale(row, val)"
          />
        </template>
      </el-table-column>
      <el-table-column prop="description" label="简介" min-width="180" show-overflow-tooltip />
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:current-page="page"
      v-model:page-size="pageSize"
      class="pagination"
      :total="total"
      :page-sizes="[10, 20, 50]"
      layout="total, sizes, prev, pager, next, jumper"
      @current-change="load"
      @size-change="onSizeChange"
    />

    <el-dialog v-model="dialogVisible" class="product-dialog" :title="isEdit ? '编辑商品' : '新增商品'" width="780px" top="6vh" destroy-on-close>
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
              <el-input-number v-model="form.price" :min="0" :precision="2" :step="1" :disabled="form.multiSpec" controls-position="right" style="width: 100%" />
              <div v-if="form.multiSpec" class="form-tip">多规格价格由各 SKU 汇总（取起步价）</div>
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
              <el-input-number v-model="form.stock" :min="0" :disabled="form.multiSpec" controls-position="right" style="width: 100%" />
              <div v-if="form.multiSpec" class="form-tip">多规格库存由各 SKU 汇总</div>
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
        <el-form-item label="多规格">
          <el-switch v-model="form.multiSpec" @change="toggleMultiSpec" active-text="开启多规格 SKU" />
        </el-form-item>
        <template v-if="form.multiSpec">
          <el-form-item label="规格组">
            <div class="spec-groups">
              <div v-for="(g, gi) in form.specGroups" :key="gi" class="spec-group-row">
                <el-input v-model="g.name" placeholder="规格名，如：颜色" style="width: 110px" />
                <div class="tag-list">
                  <el-tag v-for="(v, vi) in g.values" :key="vi" closable @close="removeSpecValue(g, vi)" style="margin-right: 6px">{{ v }}</el-tag>
                  <el-input
                    v-model="specInputs[gi]"
                    placeholder="输入后回车添加"
                    size="small"
                    style="width: 130px"
                    @keyup.enter="addSpecValue(g, gi)"
                  />
                </div>
                <el-button link type="danger" @click="removeSpecGroup(gi)">删除组</el-button>
              </div>
              <el-button size="small" @click="addSpecGroup">+ 添加规格组</el-button>
            </div>
          </el-form-item>
          <el-form-item label="SKU 列表">
            <el-table :data="form.skus" size="small" border class="sku-table">
              <el-table-column label="规格" min-width="170">
                <template #default="{ row }">{{ formatSku(row.specs) }}</template>
              </el-table-column>
              <el-table-column label="价格" width="140">
                <template #default="{ row }">
                  <el-input-number v-model="row.price" :min="0" :precision="2" controls-position="right" size="small" style="width: 100%" />
                </template>
              </el-table-column>
              <el-table-column label="库存" width="120">
                <template #default="{ row }">
                  <el-input-number v-model="row.stock" :min="0" controls-position="right" size="small" style="width: 100%" />
                </template>
              </el-table-column>
              <el-table-column label="图片" min-width="170">
                <template #default="{ row, $index }">
                  <div class="sku-image-cell">
                    <el-image v-if="row.image" :src="row.image" fit="cover" class="sku-thumb" :preview-src-list="[row.image]" preview-teleported />
                    <span v-else class="sku-no-image">用主图</span>
                    <el-button link type="primary" size="small" @click="openMedia('sku', $index)">{{ row.image ? '换图' : '选图' }}</el-button>
                    <el-button v-if="row.image" link type="danger" size="small" @click="row.image = ''">移除</el-button>
                  </div>
                </template>
              </el-table-column>
            </el-table>
            <div class="form-tip">共 {{ form.skus.length }} 个 SKU；保存后价格 / 库存将自动汇总到商品</div>
          </el-form-item>
        </template>
        <el-form-item v-else label="规格">
          <el-input v-model="form.specs" maxlength="255" placeholder="如：黑色 / 128G" />
        </el-form-item>

        <el-form-item label="商品简介">
          <el-input v-model="form.description" type="textarea" :rows="3" maxlength="500" placeholder="请输入商品简介" />
        </el-form-item>
        <el-form-item label="视频地址">
          <el-input v-model="form.videoUrl" placeholder="如 /videos/demo.mp4 或站内/外链视频地址，留空则不展示" />
        </el-form-item>
        <el-form-item label="图文详情">
          <el-input v-model="form.richDetail" type="textarea" :rows="6" placeholder="富文本 HTML，支持 <p>/<h3>/<img>/<table> 等；留空则仅展示简介" />
        </el-form-item>
        <el-form-item label="标记">
          <el-switch v-model="form.isNew" active-text="上新" style="margin-right: 24px" />
          <el-switch v-model="form.isHot" active-text="热销" />
        </el-form-item>
        <el-form-item label="主图">
          <div class="upload-row">
            <el-button @click="openMedia('main')">{{ form.image ? '更换主图' : '从媒体库选择' }}</el-button>
            <el-image v-if="form.image" :src="form.image" fit="cover" class="preview-img" :preview-src-list="[form.image]" preview-teleported />
            <el-button v-if="form.image" link type="danger" @click="form.image = ''">移除</el-button>
          </div>
          <div class="upload-tip">从站内图库或上传新图选择；单张不超过 500KB。</div>
        </el-form-item>
        <el-form-item label="相册">
          <div class="album-list">
            <div
              v-for="(url, i) in form.album"
              :key="url + i"
              class="album-item"
              draggable="true"
              @dragstart="onAlbumDragStart(i)"
              @dragover.prevent
              @drop="onAlbumDrop(i)"
            >
              <el-image :src="url" fit="cover" class="album-img" :preview-src-list="[url]" preview-teleported />
              <button
                type="button"
                class="album-cover"
                :class="{ 'is-current': form.image === url }"
                :disabled="form.image === url"
                :aria-label="form.image === url ? '当前商品封面' : '设为商品封面'"
                @click.stop="setAlbumCover(i)"
              >{{ form.image === url ? '当前封面' : '封面' }}</button>
              <span class="album-remove" @click.stop="removeAlbum(i)">✕</span>
            </div>
            <button type="button" class="album-add" @click="openMedia('album')">＋</button>
          </div>
          <div class="upload-tip">拖拽排序；点「封面」同步为主图；可多选。</div>
        </el-form-item>

      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <MediaPicker
      v-model="mediaVisible"
      :title="mediaTitle"
      :multiple="mediaMode === 'album'"
      :initial="mediaInitial"
      @confirm="onMediaConfirm"
    />
  </div>
</template>

<style scoped>
:global(.product-dialog) { max-width: calc(100vw - 32px); }
:global(.product-dialog .el-dialog__body) {
  max-height: calc(100vh - 190px);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-bottom: 56px;
}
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
.batch-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 12px;
  margin-bottom: 10px;
  border-radius: var(--radius-xs);
  background: var(--admin-fill);
  font-size: 13px;
  color: var(--admin-text-2);
}
.pagination {
  margin-top: 14px;
  justify-content: flex-end;
}
.cell-img {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-xs);
}
.no-image {
  color: var(--admin-text-3);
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
  border-radius: var(--radius-xs);
}
.upload-tip {
  font-size: 12px;
  color: var(--admin-text-2);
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
  cursor: grab;
}
.album-item:active { cursor: grabbing; }
.album-cover {
  position: absolute;
  top: 0;
  left: 0;
  right: auto;
  bottom: auto;
  height: 18px;
  padding: 0 6px;
  border: none;
  border-radius: var(--radius-xs) 0 var(--radius-xs) 0;
  background: rgba(21, 18, 14, 0.62);
  color: #fff;
  font-size: 9px;
  cursor: pointer;
  opacity: 1;
}
.album-cover.is-current {
  background: var(--admin-primary);
  color: var(--admin-on-primary);
  cursor: default;
}
.album-cover:focus-visible {
  outline: 2px solid var(--admin-primary);
  outline-offset: 1px;
}
.album-img {
  width: 72px;
  height: 72px;
  border-radius: var(--radius-xs);
}
.album-remove {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--admin-danger);
  color: var(--on-brand);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  cursor: pointer;
}
.album-add {
  width: 72px;
  height: 72px;
  border: 1px dashed var(--admin-text-3);
  border-radius: var(--radius-xs);
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: var(--admin-text-2);
  cursor: pointer;
}
.album-add:hover {
  border-color: var(--admin-primary);
  color: var(--admin-primary);
}
.form-tip {
  font-size: 12px;
  color: var(--admin-text-3);
  margin-top: 4px;
  line-height: 1.5;
}
.spec-groups {
  width: 100%;
}
.spec-group-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.tag-list {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1;
  min-width: 200px;
}
.sku-table {
  width: 100%;
}
.sku-image-cell {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.sku-thumb {
  width: 32px;
  height: 40px;
  border-radius: var(--radius-xs);
  flex-shrink: 0;
}
.sku-no-image {
  font-size: 11px;
  color: var(--admin-text-3);
}
</style>
