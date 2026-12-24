// Vant 按需注册：仅安装项目实际使用的组件（样式保留全量 CSS，体积占比小）
import {
  ActionBar, ActionBarButton, ActionBarIcon, Button, Cell, CellGroup, Checkbox,
  Dialog,
  Empty, Field, Form, Grid, GridItem, Icon, List, Loading, NavBar, Popup, PullRefresh,
  Radio, RadioGroup, Rate, Search, Sidebar, SidebarItem, Skeleton, Step, Stepper,
  Steps, SubmitBar, Swipe, SwipeCell, SwipeItem, Switch, Tab, Tabbar, TabbarItem,
  Tabs, Tag, Uploader
} from 'vant'
import 'vant/lib/index.css'

const components = [
  ActionBar, ActionBarButton, ActionBarIcon, Button, Cell, CellGroup, Checkbox,
  Dialog,
  Empty, Field, Form, Grid, GridItem, Icon, List, Loading, NavBar, Popup, PullRefresh,
  Radio, RadioGroup, Rate, Search, Sidebar, SidebarItem, Skeleton, Step, Stepper,
  Steps, SubmitBar, Swipe, SwipeCell, SwipeItem, Switch, Tab, Tabbar, TabbarItem,
  Tabs, Tag, Uploader
]

export default {
  install(app) {
    components.forEach(c => app.use(c))
  }
}
