<template>
  <view class="container">
    <view class="page-title">数据导出</view>
    
    <!-- 台区选择 -->
    <view class="select-section">
      <view class="section-title">选择导出范围</view>
      <view class="select-options">
        <view 
          class="option-item" 
          :class="{'active': exportMode === 'single'}"
          @click="exportMode = 'single'"
        >
          <text class="option-text">当前台区</text>
        </view>
        <view 
          class="option-item" 
          :class="{'active': exportMode === 'multiple'}"
          @click="exportMode = 'multiple'"
        >
          <text class="option-text">多台区</text>
        </view>
      </view>
    </view>
    
    <!-- 多台区选择列表 -->
    <view class="area-list" v-if="exportMode === 'multiple'">
      <view class="section-title">选择台区（已选{{selectedAreaIds.length}}个）</view>
      <view 
        class="area-item" 
        v-for="area in store.areaList" 
        :key="area.id"
        @click="toggleAreaSelect(area.id)"
      >
        <view class="area-checkbox">
          <uni-icons 
            :type="selectedAreaIds.includes(area.id) ? 'checkbox-filled' : 'circle'" 
            :color="selectedAreaIds.includes(area.id) ? '#1677ff' : '#999'"
            size="22"
          ></uni-icons>
        </view>
        <view class="area-info">
          <text class="area-name">{{area.areaName}}</text>
          <text class="area-count">用户数：{{area.userList?.length || 0}}</text>
        </view>
      </view>
    </view>
    
    <!-- 导出信息 -->
    <view class="export-info">
      <view class="info-item">
        <text class="info-label">导出内容：</text>
        <text class="info-value">台区+用户+状态+型号</text>
      </view>
      <view class="info-item">
        <text class="info-label">文件格式：</text>
        <text class="info-value">Excel (.xlsx)</text>
      </view>
      <view class="info-item">
        <text class="info-label">照片状态：</text>
        <text class="info-value">标记为"已拍照"/"未完成"</text>
      </view>
    </view>
    
    <!-- 导出按钮 -->
    <view class="export-actions">
      <button 
        class="btn btn-primary" 
        @click="handleExport"
        :disabled="exporting || (exportMode === 'multiple' && selectedAreaIds.length === 0)"
      >
        <uni-icons v-if="exporting" type="spinner-cycle" size="18" color="#fff"></uni-icons>
        <text>{{exporting ? '导出中...' : '开始导出'}}</text>
      </button>
    </view>
    
    <!-- 进度条 -->
    <view class="progress-section" v-if="exporting">
      <view class="progress-bar">
        <view class="progress-fill" :style="{width: progress + '%'}"></view>
      </view>
      <text class="progress-text">{{progressMessage}}</text>
    </view>
    
    <!-- 导出结果 -->
    <view class="result-section" v-if="exportResult">
      <view class="result-success" v-if="exportResult.success">
        <view class="result-icon">
          <uni-icons type="checkmarkempty" size="40" color="#52c41a"></uni-icons>
        </view>
        <text class="result-title">导出成功</text>
        <text class="result-path">保存路径：{{exportResult.filePath}}</text>
        <view class="result-actions">
          <button class="btn btn-outline" @click="openFile">打开文件</button>
          <button class="btn btn-primary" @click="shareFile">分享文件</button>
        </view>
      </view>
      <view class="result-error" v-else>
        <view class="result-icon">
          <uni-icons type="closeempty" size="40" color="#ff4d4f"></uni-icons>
        </view>
        <text class="result-title">导出失败</text>
        <text class="result-message">{{exportResult.message}}</text>
        <button class="btn btn-primary" @click="retryExport">重试</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { onLoad } from '@dcloudio/uni-app'
import { exportSingleArea, generateExcel, saveExcelToLocal, generateFileName, shareExcel } from '@/utils/excel'
import { showSuccess, showError, showInfo } from '@/utils/toast'

const store = useAreaStore()

const areaId = ref('')
const exportMode = ref('single') // single / multiple
const selectedAreaIds = ref([])
const exporting = ref(false)
const progress = ref(0)
const progressMessage = ref('')
const exportResult = ref(null)

onLoad((options) => {
  areaId.value = options.areaId
  
  // 默认选中当前台区
  if (areaId.value) {
    selectedAreaIds.value = [Number(areaId.value)]
  }
})

// 切换台区选择
const toggleAreaSelect = (id) => {
  const index = selectedAreaIds.value.indexOf(id)
  if (index > -1) {
    selectedAreaIds.value.splice(index, 1)
  } else {
    selectedAreaIds.value.push(id)
  }
}

// 处理导出
const handleExport = async () => {
  // 重置状态
  exporting.value = true
  progress.value = 0
  progressMessage.value = '准备导出...'
  exportResult.value = null
  
  try {
    let filePath = ''
    
    if (exportMode.value === 'single') {
      // 单台区导出
      const area = store.areaList.find(a => a.id == areaId.value)
      if (!area) {
        throw new Error('未找到台区数据')
      }
      
      // 深拷贝数据，确保数据完整
      const areaData = {
        ...area,
        userList: (area.userList || []).map(user => ({
          ...user,
          collectPhotos: user.collectPhotos || [],
          installPhotos: user.installPhotos || []
        }))
      }
      
      // 关键日志：开始导出
      console.log(`开始导出: 台区数量 1, 总用户数 ${areaData.userList.length}`)
      
      progress.value = 10
      progressMessage.value = `正在导出：${area.areaName}`
      
      // 生成Excel
      const excelData = await generateExcel({
        areaList: [areaData],
        onProgress: (p) => {
          progressMessage.value = p.message
          progress.value = 10 + Math.round((p.current / p.total) * 70)
        }
      })
      
      progress.value = 80
      progressMessage.value = '正在保存文件...'
      
      // 生成文件名并保存
      const fileName = generateFileName([areaData], areaData.builder, null)
      filePath = await saveExcelToLocal(excelData, fileName)
      
    } else {
      // 多台区导出
      if (selectedAreaIds.value.length === 0) {
        throw new Error('请至少选择一个台区')
      }
      
      const areasToExport = store.areaList.filter(a => 
        selectedAreaIds.value.includes(a.id)
      )
      
      // 深拷贝数据
      const areasData = areasToExport.map(area => ({
        ...area,
        userList: (area.userList || []).map(user => ({
          ...user,
          collectPhotos: user.collectPhotos || [],
          installPhotos: user.installPhotos || []
        }))
      }))
      
      // 计算总用户数
      const totalUsers = areasData.reduce((sum, area) => sum + (area.userList?.length || 0), 0)
      
      // 关键日志：开始导出
      console.log(`开始导出: 台区数量 ${areasData.length}, 总用户数 ${totalUsers}`)
      
      progress.value = 10
      progressMessage.value = `正在导出 ${areasData.length} 个台区...`
      
      // 生成Excel（包含多个Sheet）
      const excelData = await generateExcel({
        areaList: areasData,
        onProgress: (p) => {
          progressMessage.value = p.message
          progress.value = 10 + Math.round((p.current / p.total) * 70)
        }
      })
      
      progress.value = 80
      progressMessage.value = '正在保存文件...'
      
      // 生成文件名并保存
      const fileName = generateFileName(areasData, areasData[0].builder, null)
      filePath = await saveExcelToLocal(excelData, fileName)
    }
    
    // 导出成功
    progress.value = 100
    progressMessage.value = '导出完成'
    
    // 关键日志：导出成功
    console.log(`导出成功: ${filePath}`)
    
    // 提取文件名用于显示
    const fileName = filePath.split('/').pop()
    
    exportResult.value = {
      success: true,
      filePath: filePath,
      fileName: fileName
    }
    
    // 延迟隐藏进度
    setTimeout(() => {
      exporting.value = false
    }, 500)
    
  } catch (error) {
    // 关键日志：导出失败（仅显示错误消息）
    console.error(`导出失败: ${error.message}`)
    
    exporting.value = false
    exportResult.value = {
      success: false,
      message: error.message || '导出失败，请重试'
    }
  }
}

// 打开文件
const openFile = () => {
  if (!exportResult.value?.filePath) return
  
  // #ifdef APP-PLUS
  plus.runtime.openFile(exportResult.value.filePath, {}, (error) => {
    showError('打开文件失败: ' + error.message)
  })
  // #endif
  
  // #ifdef MP-WEIXIN
  wx.openDocument({
    filePath: exportResult.value.filePath,
    fileType: 'xlsx',
    success: () => {
      showSuccess('文件打开成功')
    },
    fail: (error) => {
      showError('打开文件失败: ' + error.errMsg)
    }
  })
  // #endif
}

// 分享文件
const shareFile = async () => {
  if (!exportResult.value?.filePath) return
  
  try {
    await shareExcel(exportResult.value.filePath)
    showSuccess('分享成功')
  } catch (error) {
    showError(error.message)
  }
}

// 重试导出
const retryExport = () => {
  exportResult.value = null
  handleExport()
}
</script>

<style scoped>
.container {
  padding: 20rpx;
  background-color: #f5f5f5;
  min-height: 100vh;
}

.page-title {
  font-size: 36rpx;
  font-weight: bold;
  text-align: center;
  padding: 30rpx 0;
  color: #333;
}

/* 选择区域 */
.select-section {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #333;
  margin-bottom: 20rpx;
}

.select-options {
  display: flex;
  gap: 20rpx;
}

.option-item {
  flex: 1;
  padding: 20rpx;
  border: 2rpx solid #d9d9d9;
  border-radius: 8rpx;
  text-align: center;
  transition: all 0.3s;
}

.option-item.active {
  border-color: #1677ff;
  background: #e6f7ff;
}

.option-text {
  font-size: 28rpx;
  color: #333;
}

/* 台区列表 */
.area-list {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  max-height: 400rpx;
  overflow-y: auto;
}

.area-item {
  display: flex;
  align-items: center;
  padding: 20rpx;
  border-bottom: 1rpx solid #f0f0f0;
}

.area-item:last-child {
  border-bottom: none;
}

.area-checkbox {
  margin-right: 20rpx;
}

.area-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.area-name {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.area-count {
  font-size: 24rpx;
  color: #999;
  margin-top: 5rpx;
}

/* 导出信息 */
.export-info {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.info-item {
  display: flex;
  align-items: center;
  padding: 10rpx 0;
}

.info-label {
  font-size: 26rpx;
  color: #666;
  width: 160rpx;
}

.info-value {
  font-size: 26rpx;
  color: #333;
}

/* 导出按钮 */
.export-actions {
  padding: 20rpx;
}

.btn {
  width: 100%;
  padding: 25rpx;
  font-size: 30rpx;
  border-radius: 8rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.btn-primary {
  background: #1677ff;
  color: #fff;
  border: none;
}

.btn-outline {
  background: #fff;
  color: #1677ff;
  border: 2rpx solid #1677ff;
}

.btn:disabled {
  opacity: 0.6;
}

/* 进度条 */
.progress-section {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.progress-bar {
  height: 20rpx;
  background: #f0f0f0;
  border-radius: 10rpx;
  overflow: hidden;
  margin-bottom: 15rpx;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #1677ff, #69b1ff);
  border-radius: 10rpx;
  transition: width 0.3s;
}

.progress-text {
  font-size: 26rpx;
  color: #666;
  text-align: center;
  display: block;
}

/* 导出结果 */
.result-section {
  background: #fff;
  border-radius: 12rpx;
  padding: 40rpx;
  margin-bottom: 20rpx;
}

.result-success, .result-error {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.result-icon {
  margin-bottom: 20rpx;
}

.result-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
  margin-bottom: 15rpx;
}

.result-path {
  font-size: 26rpx;
  color: #666;
  text-align: center;
  margin-bottom: 30rpx;
  word-break: break-all;
}

.result-message {
  font-size: 26rpx;
  color: #ff4d4f;
  text-align: center;
  margin-bottom: 30rpx;
}

.result-actions {
  display: flex;
  gap: 20rpx;
  width: 100%;
}

.result-actions .btn {
  flex: 1;
}
</style>