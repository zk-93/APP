<template>
	<view class="container">
		<!-- 流程状态提示 -->
		<view class="flow-status" v-if="!canInstall">
			<view class="status-warning">
				<text class="warning-icon">⚠️</text>
				<text class="warning-text">请先完成蓝牙调试并保存数据后再进行安装拍照</text>
			</view>
		</view>
		
		<StepBar :current="step" :list="['连接照','全貌照']" />
		<view class="photo-box">
			<PhotoCard v-for="(src,i) in photos" :key="i" :src="src" :title="['连接','全貌'][i]" />
		</view>
		<button class="btn" @click="takePhoto" :disabled="!canInstall">拍摄 {{ stepTitle }}</button>
		<view class="flex">
			<button v-if="step>0" class="btn" @click="prev">上一步</button>
			<button v-if="step<1" class="btn btn-primary" @click="next">下一步</button>
			<button v-if="step==1" class="btn btn-primary" @click="submit">提交安装</button>
		</view>
	</view>
</template>

<script setup>
import { ref } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { onLoad, onUnload, onShow } from '@dcloudio/uni-app'
import { showSuccess, showWarning, showError } from '@/utils/toast'
import { saveImageToPermanent } from '@/utils/imageHelper'
import StepBar from '@/components/StepBar.vue'
import PhotoCard from '@/components/PhotoCard.vue'

const store = useAreaStore()
const step = ref(0)
const photos = ref([])
const stepTitle = ['连接照', '全貌照']
const canInstall = ref(false) // 是否可以进行安装拍照（蓝牙调试保存数据后才能安装）
let areaId = '', userId = ''

onLoad((options) => {
  areaId = options.areaId
  userId = options.userId
  
  // 检查流程状态
  checkFlowStatus()
  
  // 🔥 修复：监听蓝牙数据保存事件
  uni.$on('bluetoothDataSaved', onBluetoothDataSaved)
})

// 每次显示页面时刷新状态
onShow(() => {
  // 刷新store数据，确保从本地存储读取最新数据
  store.refreshData()
  checkFlowStatus()
})

// 页面卸载时移除事件监听
onUnload(() => {
  uni.$off('bluetoothDataSaved', onBluetoothDataSaved)
})

// 蓝牙数据保存事件处理
const onBluetoothDataSaved = (data) => {
  console.log('收到蓝牙数据保存事件:', data)
  if (data && data.userId == userId && data.saved) {
    canInstall.value = true
    showSuccess('可以进行安装拍照了')
  }
}

// 检查流程状态
const checkFlowStatus = () => {
  const area = store.areaList.find(a => a.id == areaId)
  if (area) {
    const user = area.userList.find(u => u.id == userId)
    if (user) {
      // 只有蓝牙调试数据已才能进行安装拍照
      canInstall.value = !!user.bluetoothDataSaved
      console.log('安装拍照状态检查:', {
        areaId,
        userId,
        bluetoothDataSaved: user.bluetoothDataSaved,
        canInstall: canInstall.value
      })
    }
  }
}

const takePhoto = () => {
  if (!canInstall.value) {
    showWarning('请先完成蓝牙调试并保存数据')
    return
  }
  
  uni.chooseImage({ 
    count: 1,
    success: async (res) => {
      try {
        const tempPath = res.tempFilePaths[0]
        // 保存到永久存储目录
        const photoType = step.value === 0 ? 'install_connect' : 'install_full'
        const permanentPath = await saveImageToPermanent(tempPath, userId, photoType)
        photos.value[step.value] = permanentPath
        showSuccess('拍照成功')
      } catch (error) {
        console.error('保存照片失败:', error)
        // 保存失败时仍然使用原路径
        photos.value[step.value] = res.tempFilePaths[0]
        showSuccess('拍照成功')
      }
    },
    fail: (error) => {
      console.error('拍照失败:', error)
      showError('拍照失败')
    }
  })
}

const next = () => step.value++
const prev = () => step.value--

const submit = () => {
  // 检查是否拍摄了所有照片
  if (!photos.value[0] || !photos.value[1]) {
    showWarning('请拍摄完整的安装照片')
    return
  }
  
  // 更新用户安装照片和状态
  store.updateUser(areaId, userId, { 
    installPhotos: photos.value,
    checkStatus: '已安装'
  })
  
  // 更新用户流程状态为已安装
  store.updateUserFlow(userId, 'INSTALLED')
  
  showSuccess('安装完成')
  setTimeout(() => uni.navigateBack(), 1500)
}
</script>

<style scoped>
.container {
  padding: 20rpx;
  background-color: #f5f5f5;
  min-height: 100vh;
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

.flex {
  display: flex;
  gap: 10rpx;
  padding: 20rpx;
}

.photo-box {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  padding: 20rpx;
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

.btn:disabled {
  opacity: 0.6;
}
</style>