<template>
  <view class="card">
    <view class="title">用户信息：{{user.userName}}</view>
    
    <view class="info-item">
      <text>流程进度：</text>
      <text class="status-text">{{getFlowStatus(user.flowStatus)}}</text>
    </view>

    <!-- 操作按钮 -->
    <view class="btn-group">
      <button class="btn btn-primary btn-full" @click="goCollect" :disabled="isButtonDisabled('collect')">开始收资拍照</button>
      <button class="btn btn-full" @click="goBluetooth" :disabled="isButtonDisabled('bluetooth')">开始蓝牙调试</button>
      <button class="btn btn-full" @click="goInstall" :disabled="isButtonDisabled('install')">开始安装拍照</button>
      <button class="btn btn-warning btn-full" @click="setCannotInstall">
        {{ user.flowStatus === 'CANNOT_INSTALL' ? '因客观原因无法安装（再次点击解锁）' : '因客观原因无法安装' }}
      </button>
    </view>

    <!-- 照片展示 -->
    <view class="photo-group">
      <view class="photo-title">收资照片：{{ user.collectPhotos?.length || 0 }} 张</view>
      <view class="photo-title">安装照片：{{ user.installPhotos?.length || 0 }} 张</view>
      <view class="photo-title">设备品牌：{{ user.brand || '待识别' }}</view>
      <view class="photo-title">设备型号：{{ user.model || '待识别' }}</view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { showSuccess, showWarning } from '@/utils/toast'

const store = useAreaStore()
const user = ref({})
// 存储路由参数
let areaId = '', userId = ''

// 仅页面加载时获取一次数据（彻底解决刷新）
onLoad((options) => {
  areaId = options.areaId
  userId = options.userId
  
  // 获取台区数据
  const area = store.areaList.find(item => item.id == areaId)
  if (area) {
    // 匹配对应用户
    user.value = area.userList.find(item => item.id == userId) || {}
  }
})

// 每次显示页面时刷新数据（实时同步状态）
onShow(() => {
  refreshUserData()
})

// 刷新用户数据
const refreshUserData = () => {
  const area = store.areaList.find(item => item.id == areaId)
  if (area) {
    user.value = area.userList.find(item => item.id == userId) || {}
  }
}

// 获取流程状态显示文本
const getFlowStatus = (status) => {
  const statusMap = {
    'NOT_COLLECT': '未收资',
    'COLLECTED': '已收资，未安装',
    'INSTALLED': '已安装',
    'CANNOT_INSTALL': '无法安装'
  }
  return statusMap[status] || '未收资'
}

// 判断按钮是否禁用
const isButtonDisabled = (type) => {
  // 如果用户状态是"无法安装"，禁用其他按钮
  if (user.value.flowStatus === 'CANNOT_INSTALL') {
    return true
  }
  
  // 收资拍照：始终可用（未收资状态）
  if (type === 'collect') {
    return false
  }
  
  // 蓝牙调试：需要先完成收资
  if (type === 'bluetooth') {
    return user.value.flowStatus === 'NOT_COLLECT'
  }
  
  // 安装拍照：需要先保存蓝牙调试数据
  if (type === 'install') {
    return !user.value.bluetoothDataSaved
  }
  
  return false
}

// 设置用户无法安装状态（支持二次点击解锁）
const setCannotInstall = () => {
  // 如果已经是无法安装状态，则解锁（恢复之前的状态）
  if (user.value.flowStatus === 'CANNOT_INSTALL') {
    uni.showModal({
      title: '解锁确认',
      content: '确定要解锁该用户吗？解锁后将恢复之前的状态。',
      confirmColor: '#1677ff',
      cancelColor: '#666666',
      success: (res) => {
        if (res.confirm) {
          // 恢复之前的状态
          const previousStatus = user.value.previousFlowStatus || 'NOT_COLLECT'
          store.updateUserFlow(userId, previousStatus)
          // 清除之前保存的状态
          store.updateUser(areaId, userId, { previousFlowStatus: null })
          showSuccess('已解锁，状态已恢复')
          refreshUserData()
        }
      }
    })
  } else {
    // 第一次点击，标记为无法安装
    uni.showModal({
      title: '确认无法安装',
      content: '确定因客观原因无法安装该用户设备吗？',
      confirmColor: '#1677ff',
      cancelColor: '#666666',
      success: (res) => {
        if (res.confirm) {
          // 保存当前状态，以便解锁时恢复
          store.updateUser(areaId, userId, { previousFlowStatus: user.value.flowStatus })
          store.setUserCannotInstall(userId)
          showSuccess('已标记为无法安装')
          refreshUserData()
        }
      }
    })
  }
}

// 开始收资拍照
const goCollect = () => {
  // 如果用户状态是"无法安装"，不允许收资
  if (user.value.flowStatus === 'CANNOT_INSTALL') {
    showWarning('该用户已标记为无法安装')
    return
  }
  uni.navigateTo({ 
    url: `/pages/photo/collect?areaId=${areaId}&userId=${userId}` 
  })
}

// 开始安装拍照
const goInstall = () => {
  // 如果用户状态是"无法安装"，不允许安装
  if (user.value.flowStatus === 'CANNOT_INSTALL') {
    showWarning('该用户已标记为无法安装')
    return
  }
  // 检查是否已保存蓝牙调试数据
  if (!user.value.bluetoothDataSaved) {
    showWarning('请先完成蓝牙调试并保存数据')
    return
  }
  uni.navigateTo({ 
    url: `/pages/photo/install?areaId=${areaId}&userId=${userId}` 
  })
}

// 开始蓝牙调试
const goBluetooth = () => {
  // 如果用户状态是"无法安装"，不允许蓝牙调试
  if (user.value.flowStatus === 'CANNOT_INSTALL') {
    showWarning('该用户已标记为无法安装')
    return
  }
  // 检查是否已收资
  if (user.value.flowStatus === 'NOT_COLLECT') {
    showWarning('请先完成收资拍照')
    return
  }
  uni.navigateTo({ 
    url: `/pages/bluetooth/debug?areaId=${areaId}&userId=${userId}` 
  })
}
</script>

<style scoped>
.card { padding: 30rpx; }
.title { font-size: 32rpx; font-weight: bold; margin-bottom: 20rpx; }
.info-item { font-size: 28rpx; margin: 10rpx 0; }
.status-text { color: #1677ff; font-weight: bold; }
.btn-group { margin: 30rpx 0; }
.btn-full { 
  width: 100%; 
  margin-bottom: 20rpx; 
  padding: 25rpx; 
  font-size: 30rpx; 
  border-radius: 8rpx; 
  border: none;
}
.btn-full:last-child { 
  margin-bottom: 0; 
}
.btn-primary { 
  background: #1677ff; 
  color: #fff; 
}
.btn { 
  background: #fff; 
  color: #1677ff; 
  border: 1rpx solid #1677ff; 
}

.btn-warning {
  background: #ff9800;
  color: #fff;
  border: 1rpx solid #ff9800;
}
.photo-group { margin-top: 30rpx; }
.photo-title { font-size: 26rpx; color: #666; margin: 10rpx 0; }
</style>