<template>
	<view class="container">
		<view class="photo-guide">
			<view class="guide-text">拍照指引：正面→铭牌→型号→接口→提交</view>
		</view>

		<view class="photo-section">
			<view class="photo-item">
				<view class="photo-icon">
					<uni-icons type="camera-filled" size="40" color="#1677ff"></uni-icons>
				</view>
				<view class="photo-info">
					<view class="photo-title">逆变器正面照</view>
				</view>
				<view class="photo-actions">
					<button class="btn-small" :class="{'btn-take': !photos.front, 'btn-retake': photos.front}" @click="handlePhotoAction('front')">
						{{photos.front ? '重拍' : '拍照'}}
					</button>
				</view>
				<view v-if="photos.front" class="photo-preview" @click="previewPhoto('front')">
				<image :src="photos.front" mode="aspectFill" class="preview-image"></image>
				<view class="preview-text">点击查看原图</view>
			</view>
		</view>

			<view class="photo-item">
				<view class="photo-icon">
					<uni-icons type="camera-filled" size="40" color="#1677ff"></uni-icons>
				</view>
				<view class="photo-info">
					<view class="photo-title">逆变器铭牌照</view>
				</view>
				<view class="photo-actions">
					<button class="btn-small" :class="{'btn-take': !photos.nameplate, 'btn-retake': photos.nameplate}" @click="handlePhotoAction('nameplate')">
						{{photos.nameplate ? '重拍' : '拍照'}}
					</button>
				</view>
				<view v-if="photos.nameplate" class="photo-preview" @click="previewPhoto('nameplate')">
					<image :src="photos.nameplate" mode="aspectFill" class="preview-image"></image>
					<view class="preview-text">点击查看原图</view>
				</view>
			</view>

			<view class="photo-item">
				<view class="photo-icon">
					<uni-icons type="camera-filled" size="40" color="#1677ff"></uni-icons>
				</view>
				<view class="photo-info">
					<view class="photo-title">逆变器型号识别</view>
					<view class="model-info">
						<view class="model-row">
							<text class="model-label">型号：</text>
							<text class="model-value">{{ocrModel || '拍照识别'}}</text>
						</view>
						<view class="model-row">
							<text class="model-label">功率：</text>
							<text class="model-value">{{fillPower || '手动填写'}}</text>
						</view>
					</view>
				</view>
				<view class="photo-actions">
					<button class="btn-small" @click="goModelRecognition">型号识别</button>
				</view>
</view>

			<view class="photo-item">
				<view class="photo-icon">
					<uni-icons type="camera-filled" size="40" color="#1677ff"></uni-icons>
				</view>
				<view class="photo-info">
					<view class="photo-title">逆变器接口照</view>
				</view>
				<view class="photo-actions">
					<button class="btn-small" :class="{'btn-take': !photos.interface, 'btn-retake': photos.interface}" @click="handlePhotoAction('interface')">
						{{photos.interface ? '重拍' : '拍照'}}
					</button>
				</view>
				<view v-if="photos.interface" class="photo-preview" @click="previewPhoto('interface')">
					<image :src="photos.interface" mode="aspectFill" class="preview-image"></image>
					<view class="preview-text">点击查看原图</view>
				</view>
			</view>
		</view>

		<view class="submit-section">
			<button class="btn btn-primary" @click="submitCollect">提交收资</button>
		</view>
	</view>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { getInverterData, setInverterData } from '@/utils/storage'
import { showSuccess, showError, showInfo, showWarning } from '@/utils/toast'
import { saveImageToPermanent } from '@/utils/imageHelper'

const store = useAreaStore()
const photos = ref({})
const ocrModel = ref('') // OCR识别的型号
const fillPower = ref('') // 型号识别页面填写的功率
let areaId = '', userId = ''

onLoad((options) => {
  areaId = options.areaId
  userId = options.userId
  
  // 加载已保存的照片和型号识别数据
  loadSavedData()
  
  // 监听型号识别页保存事件
  uni.$on('modelSaved', onModelSaved)
})

// 每次显示页面时刷新数据
onShow(() => {
  loadSavedData()
})

// 页面卸载时移除事件监听
onUnload(() => {
  uni.$off('modelSaved', onModelSaved)
})

// 型号识别保存事件处理
const onModelSaved = (data) => {
  console.log('收到型号保存事件:', data)
  if (data) {
    // 更新型号和功率
    if (data.model) {
      ocrModel.value = data.model
    }
    if (data.power) {
      fillPower.value = data.power
    }
    
    // 处理支持/不支持状态
    if (data.support === 1) {
      // 支持：更新设备品牌为下拉选择的品牌
      store.updateUser(areaId, userId, {
        brand: data.supportBrand || data.brand,
        deviceBrand: data.supportBrand || data.brand
      })
      showSuccess(`型号同步成功，设备品牌：${data.supportBrand || data.brand}`)
    } else if (data.support === 0) {
      // 不支持：更新设备品牌为"不支持"，状态改为"因客观原因无法安装"
      store.updateUser(areaId, userId, {
        brand: '不支持',
        deviceBrand: '不支持',
        status: '因客观原因无法安装',
        checkStatus: '因客观原因无法安装'
      })
      showSuccess('已标记为不支持')
    } else if (data.model) {
      // 普通型号识别（无支持/不支持操作）
      showSuccess(`型号同步成功: ${data.model}`)
    }
  }
}

// 加载已保存的数据
const loadSavedData = () => {
  try {
    // 加载照片路径
    const savedPhotos = uni.getStorageSync(`inverterPics_${userId}`)
    if (savedPhotos) {
      photos.value = savedPhotos
      console.log('加载保存的照片路径:', savedPhotos)
    }
    
    // 优先从持久化存储加载逆变器型号数据
    const inverterData = getInverterData()
    if (inverterData) {
      ocrModel.value = inverterData.model || ''
      fillPower.value = inverterData.power || ''
      console.log('从持久化存储加载逆变器型号数据:', inverterData)
    } else {
      // 兼容：从areaStore加载逆变器型号数据
      const area = store.areaList.find(a => a.id == areaId)
      if (area) {
        const user = area.userList.find(u => u.id == userId)
        if (user && user.inverterModel) {
          ocrModel.value = user.inverterModel.model || ''
          fillPower.value = user.inverterModel.power || ''
          console.log('从areaStore加载逆变器型号数据:', user.inverterModel)
        }
      }
    }
  } catch (e) {
    console.log('加载保存数据失败:', e)
  }
}

// 拍摄照片（不添加水印）
const takePhoto = (type) => {
  // 提供选择：拍照或从相册选择
  uni.showActionSheet({
    itemList: ['拍照', '从相册选择'],
    success: (res) => {
      if (res.tapIndex === 0) {
        // 拍照
        uni.chooseImage({
          count: 1,
          sourceType: ['camera'],
          success: (chooseRes) => {
            processPhoto(chooseRes.tempFilePaths[0], type)
          },
          fail: (error) => {
            console.error('拍照失败:', error)
            showError('拍照失败')
          }
        })
      } else if (res.tapIndex === 1) {
        // 从相册选择
        uni.chooseImage({
          count: 1,
          sourceType: ['album'],
          success: (chooseRes) => {
            processPhoto(chooseRes.tempFilePaths[0], type)
          },
          fail: (error) => {
            console.error('选择照片失败:', error)
            showError('选择照片失败')
          }
        })
      }
    },
    fail: (error) => {
      console.log('用户取消了选择')
    }
  })
}

// 处理照片（保存到永久目录，不添加水印）
const processPhoto = async (imagePath, type) => {
  try {
    // 保存到永久存储目录
    const permanentPath = await saveImageToPermanent(imagePath, userId, type)
    photos.value[type] = permanentPath
    showSuccess('拍照成功')
  } catch (error) {
    console.error('保存照片失败:', error)
    // 保存失败时仍然使用原路径
    photos.value[type] = imagePath
    showSuccess('拍照成功')
  }
}

// 统一处理拍照/重拍逻辑
const handlePhotoAction = (type) => {
  if (photos.value[type]) {
    // 已有照片，执行重拍逻辑
    uni.showModal({
      title: '确认重拍',
      content: '是否重新拍摄这张照片？',
      confirmColor: '#1677ff',
      cancelColor: '#666666',
      success: (res) => {
        if (res.confirm) {
          photos.value[type] = null
          takePhoto(type)
        }
      }
    })
  } else {
    // 没有照片，直接拍照
    takePhoto(type)
  }
}

// 预览照片
const previewPhoto = (type) => {
  if (photos.value[type]) {
    uni.previewImage({
      urls: [photos.value[type]],
      current: photos.value[type]
    })
  } else {
    showInfo('暂无照片')
  }
}

const goModelRecognition = () => {
  uni.navigateTo({ 
    url: `/pages/photo/model-recognition?areaId=${areaId}&userId=${userId}` 
  })
}

// 提交收资（必须三张完整照片+型号+功率）
const submitCollect = () => {
  // 检查用户是否已标记为不支持
  const area = store.areaList.find(a => a.id == areaId)
  const user = area ? area.userList.find(u => u.id == userId) : null
  
  // 如果用户状态是"因客观原因无法安装"，则跳过照片检查
  if (user && user.status === '因客观原因无法安装') {
    // 直接提交，不需要检查照片
    store.updateUserFlow(userId, 'COLLECTED')
    showSuccess('收资完成')
    setTimeout(() => {
      uni.navigateBack()
    }, 1500)
    return
  }
  
  // 检查三张必需照片
  const requiredPhotos = ['front', 'nameplate', 'interface']
  const missingPhotos = []
  
  requiredPhotos.forEach(photoType => {
    if (!photos.value[photoType]) {
      const photoNames = {
        'front': '逆变器正面照',
        'nameplate': '逆变器铭牌照',
        'interface': '逆变器接口照'
      }
      missingPhotos.push(photoNames[photoType])
    }
  })
  
  // 检查型号和功率
  const hasModel = ocrModel.value && ocrModel.value !== '拍照识别' && ocrModel.value.trim() !== ''
  const hasPower = fillPower.value && fillPower.value !== '手动填写' && fillPower.value.trim() !== ''
  
  // 如果有任何缺失，显示统一提示
  if (missingPhotos.length > 0 || !hasModel || !hasPower) {
    let missingMsg = '未完成收资工作: '
    if (missingPhotos.length > 0) {
      missingMsg += missingPhotos.join('、')
    }
    if (!hasModel) {
      missingMsg += '缺少型号识别 '
    }
    if (!hasPower) {
      missingMsg += '缺少功率填写'
    }
    
    showWarning(missingMsg)
    return
  }
  
  // 保存照片路径到本地存储
  uni.setStorageSync(`inverterPics_${userId}`, photos.value)
  
  // 更新用户状态
  const photoArray = Object.values(photos.value).filter(Boolean)
  store.updateUser(areaId, userId, { 
    collectPhotos: photoArray,
    checkStatus: '已收资，未安装'
  })
  
  // 更新用户流程状态为已收资
  store.updateUserFlow(userId, 'COLLECTED')
  
  // 提交成功提示
  showSuccess('收资完成')
  setTimeout(() => {
    uni.navigateBack()
  }, 1500)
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

.photo-guide {
	background: #e6f7ff;
	padding: 20rpx;
	border-radius: 8rpx;
	margin-bottom: 20rpx;
}

.guide-text {
	font-size: 28rpx;
	color: #1677ff;
	text-align: center;
}

.photo-section {
	background: #fff;
	border-radius: 12rpx;
	padding: 20rpx;
	margin-bottom: 20rpx;
}

.photo-item {
	padding: 30rpx 20rpx;
	border-bottom: 1rpx solid #f0f0f0;
}

.photo-item:last-child {
	border-bottom: none;
}

.photo-item-header {
	display: flex;
	align-items: center;
	margin-bottom: 20rpx;
}

.photo-icon {
	width: 80rpx;
	height: 80rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-right: 20rpx;
}

.photo-info {
	flex: 1;
}

.photo-title {
	font-size: 30rpx;
	color: #333;
	font-weight: 500;
}

.model-info {
	margin-top: 10rpx;
	padding: 15rpx;
	background: #f8f9fa;
	border-radius: 6rpx;
}

.model-row {
	display: flex;
	align-items: center;
	margin-bottom: 8rpx;
}

.model-row:last-child {
	margin-bottom: 0;
}

.model-label {
	font-size: 26rpx;
	color: #666;
	width: 80rpx;
	flex-shrink: 0;
}

.model-value {
	font-size: 26rpx;
	color: #333;
	flex: 1;
	margin-left: 10rpx;
}

.photo-actions {
	display: flex;
	gap: 10rpx;
}

.btn-small {
	padding: 10rpx 20rpx;
	font-size: 24rpx;
	border: 1rpx solid #1677ff;
	color: #1677ff;
	background: #fff;
	border-radius: 6rpx;
}

.btn-take {
	background: #1677ff;
	color: #fff;
}

.btn-retake {
	background: #fff;
	color: #1677ff;
}

.photo-preview {
	margin-top: 20rpx;
	padding: 20rpx;
	background: #f8f9fa;
	border-radius: 8rpx;
	text-align: center;
}

.preview-image {
	width: 200rpx;
	height: 150rpx;
	border-radius: 8rpx;
	border: 2rpx solid #ddd;
}

.preview-text {
	font-size: 24rpx;
	color: #666;
	margin-top: 10rpx;
}

.submit-section {
	padding: 20rpx;
}

.btn {
	width: 100%;
	padding: 25rpx;
	font-size: 30rpx;
	border-radius: 8rpx;
	border: none;
}

.btn-primary {
	background: #1677ff;
	color: #fff;
}
</style>