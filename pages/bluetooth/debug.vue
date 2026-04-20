<template>
  <view class="container">
    <view class="page-title">蓝牙调试</view>
    
    <!-- 流程状态提示 -->
    <view class="flow-status" v-if="!canDebug">
      <view class="status-warning">
        <text class="warning-icon">⚠️</text>
        <text class="warning-text">请先完成收资拍照后再进行蓝牙调试</text>
      </view>
    </view>
    
    <view class="device-info">
      <view class="info-item">
        <text class="label">设备名称：</text>
        <text class="value">{{deviceName || '未连接'}}</text>
      </view>
      <view class="info-item">
        <text class="label">连接状态：</text>
        <text class="value" :class="{'connected': isConnected, 'disconnected': !isConnected}">
          {{isConnected ? '已连接' : '未连接'}}
        </text>
      </view>
      <view class="info-item">
        <text class="label">信号强度：</text>
        <text class="value">{{signalStrength || '--'}} dBm</text>
      </view>
      <view class="info-item">
        <text class="label">数据状态：</text>
        <text class="value" :class="{'saved': dataSaved, 'unsaved': !dataSaved}">
          {{dataSaved ? '已保存' : '未保存'}}
        </text>
      </view>
    </view>

    <view class="scan-section">
      <button class="btn btn-primary" @click="scanDevices" :disabled="scanning || !canDebug">
        {{scanning ? '扫描中...' : '扫描设备'}}
      </button>
    </view>

    <view class="device-list" v-if="devices.length > 0">
      <view class="list-title">可用设备</view>
      <view class="device-item" v-for="(device, index) in devices" :key="index" @click="connectDevice(device)">
        <view class="device-name">{{device.name || '未知设备'}}</view>
        <view class="device-info-text">
          <text class="signal">信号: {{device.RSSI}} dBm</text>
          <text class="status">{{device.connected ? '已连接' : '未连接'}}</text>
        </view>
      </view>
    </view>

    <view class="debug-section" v-if="isConnected">
      <view class="section-title">调试操作</view>
      <view class="debug-buttons">
        <button class="btn" @click="readData">读取数据</button>
        <button class="btn" @click="writeData">写入数据</button>
        <button class="btn" @click="disconnectDevice">断开连接</button>
      </view>
    </view>

    <view class="data-display" v-if="receivedData">
      <view class="section-title">接收数据</view>
      <view class="data-content">{{receivedData}}</view>
    </view>

    <!-- 保存数据按钮 -->
    <view class="save-section" v-if="receivedData && !dataSaved">
      <button class="btn btn-success" @click="saveData">保存数据</button>
    </view>
    
    <view class="save-section" v-if="dataSaved">
      <view class="saved-tip">
        <text class="tip-icon">✓</text>
        <text class="tip-text">数据已保存，可以进行安装拍照</text>
      </view>
      <button class="btn btn-primary" style="margin-top: 20rpx;" @click="goToInstall">去安装拍照</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useAreaStore } from '@/store/areaStore'
import { showSuccess, showError, showWarning, showInfo } from '@/utils/toast'

const store = useAreaStore()

const deviceName = ref('')
const isConnected = ref(false)
const signalStrength = ref('')
const scanning = ref(false)
const devices = ref([])
const receivedData = ref('')
const dataSaved = ref(false) // 数据是否已保存
const canDebug = ref(false) // 是否可以进行调试（收资后才能调试）

let areaId = '', userId = ''

onLoad((options) => {
  areaId = options.areaId
  userId = options.userId
  
  // 检查用户是否已收资
  checkFlowStatus()
})

// 检查流程状态
const checkFlowStatus = () => {
  const area = store.areaList.find(a => a.id == areaId)
  if (area) {
    const user = area.userList.find(u => u.id == userId)
    if (user) {
      // 只有已收资状态才能进行蓝牙调试
      canDebug.value = user.flowStatus === 'COLLECTED'
      
      // 如果已保存过蓝牙数据，恢复状态
      if (user.bluetoothDataSaved) {
        dataSaved.value = true
      }
    }
  }
}

const scanDevices = () => {
  if (!canDebug.value) {
    showWarning('请先完成收资拍照')
    return
  }
  
  scanning.value = true
  devices.value = []
  
  // 模拟蓝牙扫描
  setTimeout(() => {
    devices.value = [
      { name: '智能电表-001', RSSI: -45, connected: false },
      { name: '智能电表-002', RSSI: -62, connected: false },
      { name: '调试设备-003', RSSI: -58, connected: false }
    ]
    scanning.value = false
    showSuccess('扫描完成')
  }, 2000)
}

const connectDevice = (device) => {
  if (!canDebug.value) {
    showWarning('请先完成收资拍照')
    return
  }
  
  // 模拟连接设备
  deviceName.value = device.name
  isConnected.value = true
  signalStrength.value = device.RSSI
  showSuccess('连接成功')
}

const disconnectDevice = () => {
  isConnected.value = false
  deviceName.value = ''
  signalStrength.value = ''
  receivedData.value = ''
  showSuccess('已断开连接')
}

const readData = () => {
  // 模拟读取数据
  receivedData.value = '电压: 220.5V, 电流: 12.3A, 功率: 2.71kW'
  dataSaved.value = false // 新读取的数据未保存
  showSuccess('数据读取成功')
}

const writeData = () => {
  uni.showModal({
    title: '写入数据',
    content: '请输入要写入的数据',
    editable: true,
    confirmColor: '#1677ff',
    cancelColor: '#666666',
    success: (res) => {
      if (res.confirm && res.content) {
        receivedData.value = res.content
        dataSaved.value = false
        showSuccess('数据写入成功')
      }
    }
  })
}

// 保存数据
const saveData = () => {
  if (!receivedData.value) {
    showWarning('暂无数据可保存')
    return
  }
  
  // 保存蓝牙调试数据到store
  store.updateUser(areaId, userId, {
    bluetoothData: receivedData.value,
    bluetoothDataSaved: true
  })
  
  dataSaved.value = true
  showSuccess('数据保存成功，可以进行安装拍照')
  
  // 🔥 修复：保存数据后通知安装拍照页面刷新状态
  uni.$emit('bluetoothDataSaved', {
    areaId: areaId,
    userId: userId,
    saved: true
  })
}

// 跳转到安装拍照页面
const goToInstall = () => {
  uni.navigateTo({
    url: `/pages/photo/install?areaId=${areaId}&userId=${userId}`
  })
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

/* 流程状态提示 */
.flow-status {
  margin-bottom: 20rpx;
}

.status-warning {
  background: #fff3cd;
  border: 1rpx solid #ffc107;
  border-radius: 12rpx;
  padding: 25rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.warning-icon {
  font-size: 32rpx;
  margin-right: 15rpx;
}

.warning-text {
  font-size: 28rpx;
  color: #856404;
}

.device-info {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15rpx 0;
  border-bottom: 1rpx solid #f0f0f0;
}

.info-item:last-child {
  border-bottom: none;
}

.label {
  font-size: 28rpx;
  color: #666;
}

.value {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.connected, .saved {
  color: #52c41a;
}

.disconnected, .unsaved {
  color: #ff4d4f;
}

.scan-section {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  text-align: center;
}

.device-list {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.list-title {
  font-size: 32rpx;
  font-weight: bold;
  margin-bottom: 20rpx;
  color: #333;
}

.device-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 25rpx;
  border: 1rpx solid #e8e8e8;
  border-radius: 8rpx;
  margin-bottom: 15rpx;
  background: #fafafa;
}

.device-item:last-child {
  margin-bottom: 0;
}

.device-name {
  font-size: 30rpx;
  color: #333;
  font-weight: 500;
}

.device-info-text {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.signal {
  font-size: 24rpx;
  color: #666;
  margin-bottom: 5rpx;
}

.status {
  font-size: 24rpx;
  color: #1677ff;
}

.debug-section {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: bold;
  margin-bottom: 20rpx;
  color: #333;
}

.debug-buttons {
  display: flex;
  gap: 20rpx;
}

.debug-buttons .btn {
  flex: 1;
}

.data-display {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.data-content {
  background: #f5f5f5;
  padding: 20rpx;
  border-radius: 8rpx;
  font-size: 26rpx;
  color: #333;
  line-height: 1.65;
  word-break: break-all;
}

/* 保存数据区域 */
.save-section {
  background: #fff;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.saved-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20rpx;
  background: #f6ffed;
  border: 1rpx solid #b7eb8f;
  border-radius: 8rpx;
}

.tip-icon {
  font-size: 32rpx;
  color: #52c41a;
  margin-right: 15rpx;
}

.tip-text {
  font-size: 28rpx;
  color: #52c41a;
}

.btn {
  padding: 20rpx 30rpx;
  font-size: 28rpx;
  border-radius: 8rpx;
  border: 1rpx solid #d9d9d9;
  background: #fff;
  color: #333;
}

.btn-primary {
  background: #1677ff;
  color: #fff;
  border: none;
}

.btn-success {
  background: #52c41a;
  color: #fff;
  border: none;
}

.btn:disabled {
  opacity: 0.6;
}
</style>