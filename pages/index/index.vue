<template>
  <view class="container">
    <!-- 可滚动台区列表（保留每个台区的导出按钮） -->
    <scroll-view class="area-scroll" scroll-y="true">
      <view class="card" v-for="item in areaList" :key="item.id">
        <!-- 台区信息区域 -->
        <view class="area-item" @click="goDetail(item)">
          <view class="text-lg">{{ item.areaName }}</view>
          <view class="text-gray">施工：{{ item.builder }} | 用户：{{ item.userList.length }}户</view>
        </view>
        <!-- 操作按钮：导出 + 删除（保留单台区导出） -->
        <view class="operate-box">
          <button class="mini-btn export" @click.stop="exportArea(item)">导出</button>
          <button class="mini-btn delete" @click.stop="openDeleteDialog(item.id)">删除</button>
        </view>
      </view>

      <!-- 空列表提示 -->
      <view class="empty" v-if="!areaList.length">
        <text>暂无台区，点击下方创建/导入</text>
      </view>
    </scroll-view>

    <!-- 删除确认弹窗 -->
    <view class="dialog-mask" v-if="showDeleteDialog" @click="showDeleteDialog = false">
      <view class="dialog-box" @click.stop>
        <view class="dialog-title">确认删除</view>
        <view class="dialog-content">删除后数据无法恢复，确定要删除吗？</view>
        <view class="dialog-btns">
          <button class="btn cancel" @click="showDeleteDialog = false">取消</button>
          <button class="btn confirm" @click="confirmDelete">确定删除</button>
        </view>
      </view>
    </view>

    <!-- 底部功能按钮栏（创建 + 导出 + 导入，三按钮布局） -->
    <view class="bottom-bar">
      <button class="btn operate-btn create-btn" @click="goCreate">创建台区</button>
      <button class="btn operate-btn export-all-btn" @click="exportAllArea">导出台区</button>
      <button class="btn operate-btn import-btn" @click="goImport">导入台区</button>
    </view>

    <!-- 批量导出选择弹窗（修复所有标签闭合问题） -->
    <view class="dialog-mask" v-if="showExportDialog" @click="showExportDialog = false">
      <view class="export-dialog-box" @click.stop>
        <view class="dialog-title">批量导出台区数据</view>
        <!-- 导出选项 -->
        <view class="export-option">
          <radio-group @change="handleExportTypeChange" :value="exportType">
            <view class="radio-item">
              <radio value="all"></radio> 导出所有台区
            </view>
            <view class="radio-item">
              <radio value="single"></radio> 导出选中台区
            </view>
          </radio-group>
        </view>
        <!-- 台区选择列表（仅导出选中时显示） -->
        <view class="area-select-list" v-if="exportType === 'single'">
          <view class="select-item" v-for="item in areaList" :key="item.id">
            <checkbox :checked="selectedAreaIds.includes(item.id.toString())" 
                      @change="(e) => handleCheckboxChange(e, item.id)"></checkbox>
            {{ item.areaName }}
          </view>
        </view>
        <!-- 操作按钮 -->
        <view class="dialog-btns">
          <button class="btn cancel" @click="showExportDialog = false">取消</button>
          <button class="btn confirm" @click="doBatchExport" :disabled="exportType === 'single' && selectedAreaIds.length === 0">确认导出</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { onShow } from '@dcloudio/uni-app'
import { shareExcel, openExcelFile } from '@/utils/excelManager'
import { showSuccess, showError, showInfo, showWarning } from '@/utils/toast'

// 初始化Store和响应式数据
const store = useAreaStore()
const areaList = ref([])
const showDeleteDialog = ref(false)
let currentDeleteId = ref('')

// 批量导出相关变量
const showExportDialog = ref(false) // 批量导出弹窗
const exportType = ref('all') // 导出类型：all-全部，single-选中
const selectedAreaIds = ref([]) // 选中的台区ID

// 页面显示时刷新台区列表
onShow(() => {
  store.refreshData()
  areaList.value = store.areaList
  // 重置导出选择
  selectedAreaIds.value = []
  exportType.value = 'all'
})

// 页面跳转方法
const goCreate = () => {
  uni.navigateTo({ url: '/pages/area/create' })
}
const goImport = () => {
  uni.navigateTo({ url: '/pages/area/import' })
}
const goDetail = (item) => {
  uni.navigateTo({ url: `/pages/area/detail?areaId=${item.id}` })
}

// 单个台区导出（直接分享已有Excel）
const exportArea = async (item) => {
  if (!item || !item.userList || item.userList.length === 0) {
    showInfo('该台区无数据可导出')
    return
  }
  
  // 检查是否有Excel文件
  if (!item.excelPath) {
    showError('该台区没有Excel文件，请重新创建台区')
    return
  }
  
  // 显示操作选项
  uni.showActionSheet({
    itemList: ['分享文件', '打开文件'],
    success: async (res) => {
      if (res.tapIndex === 0) {
        // 分享文件
        try {
          await shareExcel(item.excelPath)
        } catch (error) {
          showError('分享失败')
        }
      } else if (res.tapIndex === 1) {
        // 打开文件
        openExcelFile(item.excelPath)
      }
    }
  })
}

// 打开批量导出弹窗
const exportAllArea = () => {
  if (areaList.value.length === 0) {
    showInfo('暂无台区数据可导出')
    return
  }
  showExportDialog.value = true
}

// 切换导出类型
const handleExportTypeChange = (e) => {
  exportType.value = e.detail.value
}

// 处理checkbox勾选/取消
const handleCheckboxChange = (e, areaId) => {
  const areaIdStr = areaId.toString()
  if (e.detail.value) {
    // 勾选：添加ID
    if (!selectedAreaIds.value.includes(areaIdStr)) {
      selectedAreaIds.value.push(areaIdStr)
    }
  } else {
    // 取消：移除ID
    selectedAreaIds.value = selectedAreaIds.value.filter(id => id !== areaIdStr)
  }
}

// 执行批量导出
const doBatchExport = async () => {
  try {
    let areasToExport = []
    if (exportType.value === 'all') {
      areasToExport = areaList.value
    } else {
      areasToExport = areaList.value.filter(area => selectedAreaIds.value.includes(area.id.toString()))
    }
    
    if (areasToExport.length === 0) {
      showError('没有可导出的台区')
      return
    }
    
    // 如果只有一个台区，直接分享
    if (areasToExport.length === 1) {
      const area = areasToExport[0]
      if (area.excelPath) {
        await shareExcel(area.excelPath)
      } else {
        showError('该台区没有Excel文件')
      }
    } else {
      // 多个台区，逐个分享
      showInfo('请逐个分享台区文件')
      for (const area of areasToExport) {
        if (area.excelPath) {
          await shareExcel(area.excelPath)
        }
      }
    }
    
    showExportDialog.value = false
  } catch (err) {
    showError('导出失败')
    console.error('批量导出失败：', err)
  }
}

// 删除台区相关方法
const openDeleteDialog = (id) => {
  currentDeleteId.value = id
  showDeleteDialog.value = true
}
const confirmDelete = () => {
  store.deleteArea(currentDeleteId.value)
  areaList.value = store.areaList
  showDeleteDialog.value = false
  showSuccess('删除成功')
}
</script>

<style scoped>
/* 页面整体布局 */
.container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #f5f5f5;
}

/* 可滚动列表区域 */
.area-scroll {
  flex: 1;
  padding: 20rpx;
  overflow-y: auto;
}

/* 单个台区卡片样式 */
.card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx;
  background: #ffffff;
  border-radius: 8rpx;
  margin-bottom: 15rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.05);
}

/* 台区信息文字样式 */
.area-item {
  flex: 1;
}
.text-lg {
  font-size: 32rpx;
  font-weight: 600;
  color: #333333;
}
.text-gray {
  font-size: 24rpx;
  color: #666666;
  margin-top: 8rpx;
}

/* 操作按钮容器 */
.operate-box {
  display: flex;
  gap: 10rpx;
}
/* 小型按钮样式（导出/删除） */
.mini-btn {
  font-size: 24rpx;
  padding: 10rpx 20rpx;
  border-radius: 6rpx;
  border: none;
}
.export {
  background-color: #1677ff;
  color: #ffffff;
}
.delete {
  background-color: #ff4d4f;
  color: #ffffff;
}

/* 空列表提示 */
.empty {
  text-align: center;
  padding: 100rpx 0;
  color: #999999;
  font-size: 28rpx;
}

/* 删除弹窗遮罩 */
.dialog-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}
/* 通用弹窗内容 */
.dialog-box, .export-dialog-box {
  width: 600rpx;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 40rpx;
}
.export-dialog-box {
  max-height: 70vh;
  overflow-y: auto;
}
.dialog-title {
  text-align: center;
  font-size: 32rpx;
  font-weight: 600;
  margin-bottom: 20rpx;
  color: #333;
}
.dialog-content {
  text-align: center;
  font-size: 28rpx;
  color: #666;
  margin-bottom: 30rpx;
}
.dialog-btns {
  display: flex;
  gap: 20rpx;
  margin-top: 20rpx;
}
.dialog-btns button {
  flex: 1;
  border-radius: 8rpx;
  padding: 15rpx;
  border: none;
  font-size: 28rpx;
}
.cancel {
  background: #f5f5f5;
  color: #333;
}
.confirm {
  background: #1677ff;
  color: #fff;
}
.confirm:disabled {
  background: #cccccc;
  color: #999;
}

/* 批量导出弹窗样式 */
.export-option {
  margin-bottom: 20rpx;
  padding-bottom: 20rpx;
  border-bottom: 1px solid #eee;
}
.radio-item {
  font-size: 28rpx;
  margin-bottom: 15rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.area-select-list {
  max-height: 40vh;
  overflow-y: auto;
  margin-bottom: 20rpx;
}
.select-item {
  font-size: 28rpx;
  padding: 10rpx 0;
  display: flex;
  align-items: center;
  gap: 10rpx;
}

/* 底部功能按钮栏（三按钮布局） */
.bottom-bar {
  display: flex;
  gap: 10rpx;
  padding: 15rpx 20rpx;
  background: #ffffff;
  border-top: 1px solid #eeeeee;
}
.operate-btn {
  flex: 1;
  padding: 15rpx 0;
  border-radius: 8rpx;
  font-size: 24rpx;
  border: none;
  color: #ffffff;
}
.create-btn {
  background-color: #1677ff;
}
.export-all-btn {
  background-color: #faad14;
}
.import-btn {
  background-color: #52c41a;
}
</style>