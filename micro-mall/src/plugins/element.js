// Element Plus 按需注册：仅安装项目实际使用的组件与样式，显著减小打包体积
import {
  ElAside, ElAvatar, ElButton, ElCard, ElCol, ElContainer, ElDatePicker,
  ElDescriptions, ElDescriptionsItem, ElDialog, ElDrawer, ElDropdown, ElDropdownItem, ElDropdownMenu,
  ElEmpty,
  ElForm, ElFormItem, ElHeader, ElImage, ElInput, ElInputNumber, ElMain, ElMenu, ElMenuItem,
  ElOption, ElOptionGroup, ElPagination, ElRadio, ElRadioGroup, ElRow, ElSelect, ElSwitch,
  ElTable, ElTableColumn, ElTag, ElTooltip, ElUpload, ElLoading, ElCheckbox,
  provideGlobalConfig
} from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

import 'element-plus/es/components/base/style/css'
import 'element-plus/es/components/aside/style/css'
import 'element-plus/es/components/avatar/style/css'
import 'element-plus/es/components/button/style/css'
import 'element-plus/es/components/card/style/css'
import 'element-plus/es/components/checkbox/style/css'
import 'element-plus/es/components/col/style/css'
import 'element-plus/es/components/container/style/css'
import 'element-plus/es/components/date-picker/style/css'
import 'element-plus/es/components/descriptions/style/css'
import 'element-plus/es/components/descriptions-item/style/css'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/drawer/style/css'
import 'element-plus/es/components/empty/style/css'
import 'element-plus/es/components/dropdown/style/css'
import 'element-plus/es/components/dropdown-item/style/css'
import 'element-plus/es/components/dropdown-menu/style/css'
import 'element-plus/es/components/form/style/css'
import 'element-plus/es/components/form-item/style/css'
import 'element-plus/es/components/header/style/css'
import 'element-plus/es/components/image/style/css'
import 'element-plus/es/components/input/style/css'
import 'element-plus/es/components/input-number/style/css'
import 'element-plus/es/components/main/style/css'
import 'element-plus/es/components/menu/style/css'
import 'element-plus/es/components/menu-item/style/css'
import 'element-plus/es/components/option/style/css'
import 'element-plus/es/components/option-group/style/css'
import 'element-plus/es/components/pagination/style/css'
import 'element-plus/es/components/radio/style/css'
import 'element-plus/es/components/radio-group/style/css'
import 'element-plus/es/components/row/style/css'
import 'element-plus/es/components/select/style/css'
import 'element-plus/es/components/switch/style/css'
import 'element-plus/es/components/table/style/css'
import 'element-plus/es/components/table-column/style/css'
import 'element-plus/es/components/tag/style/css'
import 'element-plus/es/components/tooltip/style/css'
import 'element-plus/es/components/upload/style/css'
// 函数式组件与指令样式（ElMessage / ElMessageBox / v-loading）
import 'element-plus/es/components/loading/style/css'
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'
import 'element-plus/es/components/overlay/style/css'
// 主题覆盖必须在所有 Element 组件样式之后加载，才能赢过默认蓝变量
import '../assets/styles/admin-theme.css'

const components = [
  ElAside, ElAvatar, ElButton, ElCard, ElCol, ElContainer, ElDatePicker,
  ElDescriptions, ElDescriptionsItem, ElDialog, ElDrawer, ElDropdown, ElDropdownItem, ElDropdownMenu,
  ElEmpty,
  ElForm, ElFormItem, ElHeader, ElImage, ElInput, ElInputNumber, ElMain, ElMenu, ElMenuItem,
  ElOption, ElOptionGroup, ElPagination, ElRadio, ElRadioGroup, ElRow, ElSelect, ElSwitch,
  ElTable, ElTableColumn, ElTag, ElTooltip, ElUpload, ElLoading, ElCheckbox
]

export default {
  install(app) {
    components.forEach(c => app.use(c))
    provideGlobalConfig({ locale: zhCn }, app, true)
  }
}
