<template>
  <view class="container">
    <!-- 顶部状态提示 -->
    <view class="status-warning" v-if="recognitionResult.type === 'not_found'">
      <text class="warning-text">库中不存在该型号，请进行实际安装测试或联系技术支持</text>
    </view>
    
    <view class="status-success" v-if="recognitionResult.type === 'matched'">
      <text class="success-text">型号适配，型号为：{{ recognitionResult.brand }}</text>
    </view>
    
    <view class="status-error" v-if="recognitionResult.type === 'not_supported'">
      <text class="error-text">型号不适配，无法安装</text>
    </view>

    <!-- 逆变器型号识别区 -->
    <view class="recognition-section">
      <view class="section-title">逆变器型号识别</view>
      
      <view class="input-card">
        <view class="input-row">
          <view class="input-label">型号</view>
          <input 
            class="model-input" 
            placeholder="请输入型号"
            v-model="deviceModel"
            @input="onModelInput"
          />
          <view class="photo-buttons">
            <button class="btn-photo" @click="takePhotoForOcr">拍摄</button>
          </view>
        </view>
        
        <view class="input-row">
          <view class="input-label">功率</view>
          <input 
            class="power-input" 
            placeholder="请手动输入功率"
            v-model="devicePower"
          />
          <text class="power-unit">kW</text>
        </view>
        
        <!-- 型号识别按钮 -->
        <view class="recognition-btn-row">
          <button class="btn-recognition" @click="recognizeModel">型号识别</button>
          <button class="btn-cannot-judge" @click="handleCannotJudge">型号无法判断</button>
        </view>
      </view>
    </view>

    <!-- 产品测试结果（条件显示） -->
    <view class="test-results" v-if="showSupportUI">
      <!-- 实际安装测试的品牌产品品牌 - 下拉选择 -->
      <view class="brand-select-wrapper">
        <view class="brand-select-label">实际安装测试的品牌产品品牌</view>
        <uni-data-select
          v-model="selectedBrand"
          :localdata="brandOptions"
          placeholder="请选择品牌"
          class="brand-select"
        ></uni-data-select>
      </view>
      <button class="btn-test btn-light" @click="goToBluetooth">前往蓝牙调试</button>
    </view>

    <!-- 底部操作按钮（条件显示） -->
    <view class="bottom-actions" v-if="showSupportUI">
      <button class="btn-support" @click="handleSupport">支持</button>
      <button class="btn-unsupported" @click="handleUnsupported">不支持</button>
    </view>

    <!-- 图片预览与框选弹窗（双指缩放 + 四角拖拽） -->
    <view class="preview-modal" v-if="showPreviewModal" @click.stop.prevent>
      <view class="preview-header">
        <text class="preview-title">框选型号区域（双指缩放，拖拽四角调整）</text>
      </view>
      
      <!-- 双指缩放区域 -->
      <view 
        class="preview-content" 
        @touchstart="onTouchStart" 
        @touchmove="onTouchMove" 
        @touchend="onTouchEnd"
      >
        <view 
          class="image-container" 
          :style="{ 
            transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`,
            transformOrigin: 'center center'
          }"
        >
          <image 
            :src="previewImage" 
            mode="widthFix" 
            class="preview-image"
            @load="onImageLoad"
          ></image>
          
          <!-- 可拖拽四角选框 -->
          <view 
            class="selection-frame"
            :style="{
              left: frameX + 'px',
              top: frameY + 'px',
              width: frameWidth + 'px',
              height: frameHeight + 'px'
            }"
          >
            <view class="frame-border"></view>
            <!-- 四个角拖拽手柄 -->
            <view 
              class="handle handle-tl" 
              @touchstart.stop="startResize('tl', $event)" 
              @touchmove.stop="onResizeMove" 
              @touchend.stop="endResize"
            ></view>
            <view 
              class="handle handle-tr" 
              @touchstart.stop="startResize('tr', $event)" 
              @touchmove.stop="onResizeMove" 
              @touchend.stop="endResize"
            ></view>
            <view 
              class="handle handle-bl" 
              @touchstart.stop="startResize('bl', $event)" 
              @touchmove.stop="onResizeMove" 
              @touchend.stop="endResize"
            ></view>
            <view 
              class="handle handle-br" 
              @touchstart.stop="startResize('br', $event)" 
              @touchmove.stop="onResizeMove" 
              @touchend.stop="endResize"
            ></view>
          </view>
        </view>
      </view>
      
      <view class="preview-footer">
        <button class="btn-cancel" @click="cancelPreview">取消</button>
        <button class="btn-confirm" @click="confirmSelection">确定识别</button>
      </view>
      
      <!-- 隐藏的 canvas 用于裁剪 -->
      <canvas 
        canvas-id="cropCanvas" 
        class="hidden-canvas"
        :style="{ width: canvasWidth + 'px', height: canvasHeight + 'px' }"
      ></canvas>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useAreaStore } from '@/store/areaStore'
import { getInverterData, setInverterData } from '@/utils/storage'
import { showSuccess, showError, showInfo } from '@/utils/toast'

const store = useAreaStore()

// 响应式数据
const deviceModel = ref('')
const devicePower = ref('')

// 型号识别结果
const recognitionResult = reactive({
  type: '', // 'matched' | 'not_supported' | 'not_found' | ''
  brand: '' // 匹配的品牌名称
})

// 条件显示控制：下拉框、前往蓝牙测试、支持/不支持
const showSupportUI = ref(false)

// 品牌下拉选择
const selectedBrand = ref('')
const brandOptions = ref([
  { value: '阳光', text: '阳光' },
  { value: '锦浪', text: '锦浪' },
  { value: '爱士惟', text: '爱士惟' }
])

// 页面加载参数
let areaId = '', userId = ''

// 图片预览与框选相关
const showPreviewModal = ref(false)
const previewImage = ref('')
const scale = ref(1)
const translateX = ref(0)
const translateY = ref(0)

// 框选区域（相对于原图的坐标）
const frameX = ref(50)
const frameY = ref(100)
const frameWidth = ref(200)
const frameHeight = ref(60)

// Canvas 尺寸
const canvasWidth = ref(200)
const canvasHeight = ref(60)

// 双指缩放状态
let lastTouchDistance = 0
let isPinching = false

// 单指拖拽状态
let isDragging = false
let dragStartX = 0
let dragStartY = 0

// 四角拖拽状态
let resizeHandle = ''
let resizeStartX = 0
let resizeStartY = 0
let resizeStartFrameX = 0
let resizeStartFrameY = 0
let resizeStartWidth = 0
let resizeStartHeight = 0

// 图片尺寸
const imageWidth = ref(300)
const imageHeight = ref(400)

onLoad((options) => {
  areaId = options.areaId
  userId = options.userId
  
  // 优先从持久化存储加载
  const savedData = getInverterData()
  if (savedData) {
    deviceModel.value = savedData.model || ''
    devicePower.value = savedData.power || ''
    if (savedData.status) {
      recognitionResult.type = savedData.status
      recognitionResult.brand = savedData.brand || ''
    }
    console.log('从持久化存储加载逆变器数据:', savedData)
  }
  
  // 再从 areaStore 加载（兼容旧数据）
  const area = store.areaList.find(a => a.id == areaId)
  if (area) {
    const user = area.userList.find(u => u.id == userId)
    if (user && user.inverterModel) {
      if (!deviceModel.value) {
        deviceModel.value = user.inverterModel.model === '拍照识别' ? '' : user.inverterModel.model
      }
      if (!devicePower.value) {
        devicePower.value = user.inverterModel.power === '手动填写' ? '' : user.inverterModel.power
      }
    }
  }
})

// 型号输入监听
const onModelInput = (e) => {
  recognitionResult.type = ''
  recognitionResult.brand = ''
  // 输入变化时隐藏支持UI
  showSupportUI.value = false
}

// 型号无法判断处理
const handleCannotJudge = () => {
  // 显示支持UI
  showSupportUI.value = true
  showInfo('请选择实际安装测试的品牌')
}

// 拍照进行OCR识别
const takePhotoForOcr = () => {
  uni.chooseImage({
    count: 1,
    sourceType: ['camera'],
    success: (res) => {
      previewImage.value = res.tempFilePaths[0]
      showPreviewModal.value = true
      // 重置状态
      scale.value = 1
      translateX.value = 0
      translateY.value = 0
    },
    fail: (error) => {
      console.error('拍照失败:', error)
      showError('拍照失败')
    }
  })
}

// 图片加载完成
const onImageLoad = (e) => {
  uni.getImageInfo({
    src: previewImage.value,
    success: (info) => {
      imageWidth.value = info.width
      imageHeight.value = info.height
      // 初始化框选区域到图片中央
      frameWidth.value = Math.min(info.width * 0.6, 300)
      frameHeight.value = 60
      frameX.value = (info.width - frameWidth.value) / 2
      frameY.value = (info.height - frameHeight.value) / 2
    }
  })
}

// 计算两点距离
const getDistance = (touch1, touch2) => {
  const dx = touch1.clientX - touch2.clientX
  const dy = touch1.clientY - touch2.clientY
  return Math.sqrt(dx * dx + dy * dy)
}

// 触摸开始（支持双指缩放和单指拖拽）
const onTouchStart = (e) => {
  if (e.touches.length === 2) {
    // 双指缩放开始
    isPinching = true
    isDragging = false
    lastTouchDistance = getDistance(e.touches[0], e.touches[1])
  } else if (e.touches.length === 1) {
    // 单指拖拽开始
    isDragging = true
    isPinching = false
    dragStartX = e.touches[0].clientX
    dragStartY = e.touches[0].clientY
  }
}

// 触摸移动
const onTouchMove = (e) => {
  if (isPinching && e.touches.length === 2) {
    // 双指缩放
    const currentDistance = getDistance(e.touches[0], e.touches[1])
    if (lastTouchDistance > 0) {
      const scaleChange = currentDistance / lastTouchDistance
      const newScale = scale.value * scaleChange
      // 限制缩放范围 0.5 ~ 3
      scale.value = Math.max(0.5, Math.min(3, newScale))
    }
    lastTouchDistance = currentDistance
  } else if (isDragging && e.touches.length === 1) {
    // 单指拖拽
    const deltaX = (e.touches[0].clientX - dragStartX) / scale.value
    const deltaY = (e.touches[0].clientY - dragStartY) / scale.value
    translateX.value += deltaX
    translateY.value += deltaY
    dragStartX = e.touches[0].clientX
    dragStartY = e.touches[0].clientY
  }
}

// 触摸结束
const onTouchEnd = (e) => {
  if (e.touches.length < 2) {
    isPinching = false
    lastTouchDistance = 0
  }
  if (e.touches.length < 1) {
    isDragging = false
  }
}

// 开始四角拖拽调整大小
const startResize = (handle, e) => {
  resizeHandle = handle
  if (e.touches && e.touches.length === 1) {
    resizeStartX = e.touches[0].clientX
    resizeStartY = e.touches[0].clientY
    resizeStartFrameX = frameX.value
    resizeStartFrameY = frameY.value
    resizeStartWidth = frameWidth.value
    resizeStartHeight = frameHeight.value
  }
}

// 四角拖拽移动
const onResizeMove = (e) => {
  if (!resizeHandle || !e.touches || e.touches.length !== 1) return
  
  const touch = e.touches[0]
  const deltaX = (touch.clientX - resizeStartX) / scale.value
  const deltaY = (touch.clientY - resizeStartY) / scale.value
  
  const minSize = 40 // 最小框选尺寸
  
  if (resizeHandle === 'br') {
    // 右下角：调整宽高
    frameWidth.value = Math.max(minSize, Math.min(imageWidth.value - frameX.value, resizeStartWidth + deltaX))
    frameHeight.value = Math.max(minSize, Math.min(imageHeight.value - frameY.value, resizeStartHeight + deltaY))
  } else if (resizeHandle === 'bl') {
    // 左下角：调整左边和高度
    const newWidth = resizeStartWidth - deltaX
    const newX = resizeStartFrameX + deltaX
    if (newWidth >= minSize && newX >= 0) {
      frameWidth.value = newWidth
      frameX.value = newX
    }
    frameHeight.value = Math.max(minSize, Math.min(imageHeight.value - frameY.value, resizeStartHeight + deltaY))
  } else if (resizeHandle === 'tr') {
    // 右上角：调整宽度和上边
    frameWidth.value = Math.max(minSize, Math.min(imageWidth.value - frameX.value, resizeStartWidth + deltaX))
    const newHeight = resizeStartHeight - deltaY
    const newY = resizeStartFrameY + deltaY
    if (newHeight >= minSize && newY >= 0) {
      frameHeight.value = newHeight
      frameY.value = newY
    }
  } else if (resizeHandle === 'tl') {
    // 左上角：调整左边和上边
    const newWidth = resizeStartWidth - deltaX
    const newX = resizeStartFrameX + deltaX
    if (newWidth >= minSize && newX >= 0) {
      frameWidth.value = newWidth
      frameX.value = newX
    }
    const newHeight = resizeStartHeight - deltaY
    const newY = resizeStartFrameY + deltaY
    if (newHeight >= minSize && newY >= 0) {
      frameHeight.value = newHeight
      frameY.value = newY
    }
  }
}

// 结束四角拖拽
const endResize = () => {
  resizeHandle = ''
}

// 取消预览
const cancelPreview = () => {
  showPreviewModal.value = false
  previewImage.value = ''
}

// 使用 canvas 裁剪图片
const cropImage = () => {
  return new Promise((resolve, reject) => {
    const ctx = uni.createCanvasContext('cropCanvas')
    
    // 设置 canvas 尺寸为框选区域尺寸
    canvasWidth.value = frameWidth.value
    canvasHeight.value = frameHeight.value
    
    // 绘制裁剪区域
    ctx.drawImage(
      previewImage.value,
      frameX.value, // 源图片裁剪起点 X
      frameY.value, // 源图片裁剪起点 Y
      frameWidth.value, // 源图片裁剪宽度
      frameHeight.value, // 源图片裁剪高度
      0, // 绘制到 canvas 的起点 X
      0, // 绘制到 canvas 的起点 Y
      frameWidth.value, // 绘制宽度
      frameHeight.value // 绘制高度
    )
    
    ctx.draw(false, () => {
      // 导出裁剪后的图片
      uni.canvasToTempFilePath({
        canvasId: 'cropCanvas',
        width: frameWidth.value,
        height: frameHeight.value,
        success: (res) => {
          resolve(res.tempFilePath)
        },
        fail: (err) => {
          console.error('裁剪失败:', err)
          reject(err)
        }
      })
    })
  })
}

// 确定框选并识别
const confirmSelection = async () => {
  try {
    // 1. 裁剪框选区域
    const croppedImagePath = await cropImage()
    
    // 2. 调用 OCR 识别（这里模拟）
    const recognizedModel = await simulateOcrRecognition(croppedImagePath)
    
    if (recognizedModel) {
      deviceModel.value = recognizedModel
      showPreviewModal.value = false
      
      // 保存到持久化存储
      setInverterData({
        model: recognizedModel,
        power: devicePower.value,
        brand: '',
        status: ''
      })
      
      // 显示识别成功提示
      showSuccess(`识别到型号: ${recognizedModel}`)
    } else {
      showError('未识别到型号，请重新框选')
    }
  } catch (error) {
    console.error('OCR识别失败:', error)
    showError('识别失败，请重新框选')
  }
}

// 模拟OCR识别
const simulateOcrRecognition = (imagePath) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const models = ['SUN2000-10KTL-M1', 'SG10KTL-M', 'GCI-10K', 'SUN2000-5KTL-M1']
      resolve(models[Math.floor(Math.random() * models.length)])
    }, 300)
  })
}

// 型号识别 - 调用型号库比对并自动保存同步
const recognizeModel = async () => {
  if (!deviceModel.value.trim()) {
    showInfo('请先输入或拍摄识别型号')
    return
  }
  
  if (!devicePower.value.trim()) {
    showInfo('请输入功率')
    return
  }
  
  try {
    // 调用型号库比对接口
    const result = await checkModelInLibrary(deviceModel.value.trim())
    
    recognitionResult.type = result.type
    recognitionResult.brand = result.brand || ''
    
    // 自动保存型号和功率到持久化存储
    setInverterData({
      model: deviceModel.value.trim(),
      power: devicePower.value.trim(),
      brand: result.brand || '',
      status: result.type
    })
    
    // 更新areaStore中的逆变器型号数据
    store.updateInverterModel(areaId, userId, {
      model: deviceModel.value.trim(),
      power: devicePower.value.trim()
    })
    
    // 如果匹配成功，同时更新用户的brand字段
    if (result.type === 'matched') {
      store.updateUser(areaId, userId, {
        brand: result.brand,
        model: deviceModel.value.trim()
      })
      // 匹配成功时隐藏支持UI
      showSupportUI.value = false
    } else if (result.type === 'not_found') {
      // 库中不存在该型号时，显示支持UI
      showSupportUI.value = true
    }
    
    // 发送事件通知收资拍照页刷新
    uni.$emit('modelSaved', {
      model: deviceModel.value.trim(),
      power: devicePower.value.trim(),
      brand: result.brand || ''
    })
    
    // 显示识别结果
    if (result.type === 'matched') {
      showSuccess(`型号适配，品牌：${result.brand}`)
    } else if (result.type === 'not_supported') {
      showError('型号不适配，无法安装')
    } else {
      showInfo('库中不存在该型号')
    }
  } catch (error) {
    console.error('型号识别失败:', error)
    showError('型号识别失败，请重试')
  }
}

// 型号库比对接口
const checkModelInLibrary = (model) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const modelLibrary = [
        { model: 'SUN2000-5KTL-M1', brand: '华为', supported: true },
        { model: 'SUN2000-10KTL-M1', brand: '华为', supported: true },
        { model: 'SUN2000-15KTL-M1', brand: '华为', supported: true },
        { model: 'SG5KTL-M', brand: '阳光电源', supported: true },
        { model: 'SG10KTL-M', brand: '阳光电源', supported: true },
        { model: 'GCI-5K', brand: '古瑞瓦特', supported: true },
        { model: 'GCI-10K', brand: '古瑞瓦特', supported: true },
        { model: 'A', brand: '测试品牌', supported: false },
      ]
      
      const found = modelLibrary.find(item => item.model.toLowerCase() === model.toLowerCase())
      
      if (found) {
        if (found.supported) {
          resolve({ type: 'matched', brand: found.brand })
        } else {
          resolve({ type: 'not_supported', brand: '' })
        }
      } else {
        resolve({ type: 'not_found', brand: '' })
      }
    }, 500)
  })
}

// 前往蓝牙调试
const goToBluetooth = () => {
  uni.navigateTo({
    url: `/pages/bluetooth/debug?areaId=${areaId}&userId=${userId}`
  })
}

// 支持处理
const handleSupport = () => {
  // 检查是否选择了品牌
  if (!selectedBrand.value) {
    showInfo('请选择实际安装测试的品牌')
    return
  }
  
  // 保存型号和功率到持久化存储
  setInverterData({
    model: deviceModel.value || '',
    power: devicePower.value || '',
    brand: selectedBrand.value,
    status: 'supported',
    supportBrand: selectedBrand.value
  })
  
  // 更新areaStore中的逆变器型号数据
  if (deviceModel.value || devicePower.value) {
    store.updateInverterModel(areaId, userId, {
      model: deviceModel.value || '',
      power: devicePower.value || ''
    })
  }
  
  // 发送事件通知收资拍照页刷新，带支持状态
  uni.$emit('modelSaved', {
    model: deviceModel.value || '',
    power: devicePower.value || '',
    brand: selectedBrand.value,
    support: 1,
    supportBrand: selectedBrand.value
  })
  
  showSuccess('已标记为支持')
  setTimeout(() => {
    uni.navigateBack()
  }, 1500)
}

// 不支持处理
const handleUnsupported = () => {
  // 有型号则保存，没有则不保存
  if (deviceModel.value || devicePower.value) {
    setInverterData({
      model: deviceModel.value || '',
      power: devicePower.value || '',
      brand: '不支持',
      status: 'not_supported',
      supportBrand: '不支持'
    })
    
    store.updateInverterModel(areaId, userId, {
      model: deviceModel.value || '',
      power: devicePower.value || ''
    })
  } else {
    setInverterData({
      model: '',
      power: '',
      brand: '不支持',
      status: 'not_supported',
      supportBrand: '不支持'
    })
  }
  
  // 发送事件通知收资拍照页刷新，带不支持状态
  uni.$emit('modelSaved', {
    model: deviceModel.value || '',
    power: devicePower.value || '',
    brand: '不支持',
    support: 0,
    supportBrand: '不支持'
  })
  
  showSuccess('已标记为不支持')
  setTimeout(() => {
    uni.navigateBack()
  }, 1500)
}
</script>

<style scoped>
.container {
  min-height: 100vh;
  background-color: #f8f9fa;
  padding-bottom: 150rpx;
}

/* 状态提示 */
.status-warning {
  background-color: #fff3cd;
  border: 1rpx solid #ffc107;
  border-radius: 8rpx;
  padding: 20rpx;
  margin: 20rpx 30rpx;
}

.warning-text {
  color: #856404;
  font-size: 28rpx;
  text-align: center;
  line-height: 1.5;
}

.status-success {
  background-color: #d4edda;
  border: 1rpx solid #c3e6cb;
  border-radius: 8rpx;
  padding: 20rpx;
  margin: 20rpx 30rpx;
}

.success-text {
  color: #155724;
  font-size: 28rpx;
  text-align: center;
  line-height: 1.5;
  font-weight: 500;
}

.status-error {
  background-color: #f8d7da;
  border: 1rpx solid #f5c6cb;
  border-radius: 8rpx;
  padding: 20rpx;
  margin: 20rpx 30rpx;
}

.error-text {
  color: #721c24;
  font-size: 28rpx;
  text-align: center;
  line-height: 1.5;
  font-weight: 500;
}

/* 识别区域 */
.recognition-section {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin: 0 30rpx 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
}

.section-title {
  font-size: 32rpx;
  color: #333;
  font-weight: 600;
  margin-bottom: 25rpx;
}

.input-card {
  background: #fafafa;
  border-radius: 12rpx;
  padding: 25rpx;
}

.input-row {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.input-row:last-child {
  margin-bottom: 0;
}

.input-label {
  width: 80rpx;
  font-size: 30rpx;
  color: #666;
  font-weight: 500;
  flex-shrink: 0;
}

.model-input, .power-input {
  flex: 1;
  height: 70rpx;
  border: 1rpx solid #e0e0e0;
  border-radius: 8rpx;
  padding: 0 20rpx;
  font-size: 28rpx;
  margin: 0 15rpx;
  background: #ffffff;
}

.power-input {
  background: #ffffff;
  color: #333;
}

.power-unit {
  font-size: 28rpx;
  color: #666;
  margin-left: 10rpx;
}

.photo-buttons {
  display: flex;
  gap: 10rpx;
}

.btn-photo {
  padding: 15rpx 20rpx;
  font-size: 26rpx;
  border-radius: 8rpx;
  border: none;
  min-width: 100rpx;
  background-color: #2196f3;
  color: #ffffff;
}

/* 型号识别按钮 */
.recognition-btn-row {
  margin-top: 25rpx;
  padding-top: 25rpx;
  border-top: 1rpx solid #e0e0e0;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.btn-recognition {
  width: 100%;
  padding: 25rpx;
  font-size: 30rpx;
  border-radius: 12rpx;
  border: none;
  background: linear-gradient(135deg, #1677ff 0%, #0958d9 100%);
  color: #ffffff;
  font-weight: 500;
}

.btn-cannot-judge {
  width: 100%;
  padding: 25rpx;
  font-size: 30rpx;
  border-radius: 12rpx;
  border: 2rpx solid #ff9800;
  background: #fff;
  color: #ff9800;
  font-weight: 500;
}

/* 产品测试结果 */
.test-results {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 0 30rpx;
  margin-bottom: 40rpx;
}

/* 品牌下拉选择 */
.brand-select-wrapper {
  background: #ffffff;
  border-radius: 12rpx;
  padding: 25rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
}

.brand-select-label {
  font-size: 28rpx;
  color: #333;
  margin-bottom: 15rpx;
  font-weight: 500;
}

.brand-select {
  width: 100%;
}

.btn-test {
  width: 100%;
  padding: 25rpx 20rpx;
  font-size: 28rpx;
  border-radius: 12rpx;
  border: none;
  text-align: center;
}

.btn-light {
  background-color: #e3f2fd;
  color: #1976d2;
}

/* 底部操作按钮 */
.bottom-actions {
  display: flex;
  gap: 30rpx;
  padding: 0 30rpx;
  position: fixed;
  bottom: 40rpx;
  left: 0;
  right: 0;
}

.btn-support, .btn-unsupported {
  flex: 1;
  padding: 30rpx;
  font-size: 32rpx;
  border-radius: 12rpx;
  border: none;
  font-weight: 500;
}

.btn-support {
  background-color: #4caf50;
  color: #ffffff;
}

.btn-unsupported {
  background-color: #f44336;
  color: #ffffff;
}

/* 图片预览与框选弹窗 */
.preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.9);
  z-index: 999;
  display: flex;
  flex-direction: column;
}

.preview-header {
  padding: 30rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(0, 0, 0, 0.5);
}

.preview-title {
  color: #fff;
  font-size: 32rpx;
  font-weight: 500;
}

.preview-actions {
  display: flex;
  gap: 20rpx;
}

.btn-zoom {
  padding: 15rpx 30rpx;
  font-size: 26rpx;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  border: 1rpx solid rgba(255, 255, 255, 0.3);
  border-radius: 8rpx;
}

.preview-content {
  flex: 1;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.image-container {
  position: relative;
  transform-origin: center center;
  transition: transform 0.1s ease;
}

.preview-image {
  width: 600rpx;
  display: block;
}

.selection-frame {
  position: absolute;
  border: 4rpx solid #52c41a;
  background: rgba(82, 196, 26, 0.1);
  box-shadow: 0 0 0 9999rpx rgba(0, 0, 0, 0.5);
}

.frame-border {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border: 2rpx dashed #52c41a;
}

.frame-handles {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.handle {
  position: absolute;
  width: 40rpx;
  height: 40rpx;
  background: #52c41a;
  border-radius: 50%;
}

.handle-tl {
  top: -20rpx;
  left: -20rpx;
}

.handle-tr {
  top: -20rpx;
  right: -20rpx;
}

.handle-bl {
  bottom: -20rpx;
  left: -20rpx;
}

.handle-br {
  bottom: -20rpx;
  right: -20rpx;
}

.preview-footer {
  padding: 30rpx;
  display: flex;
  gap: 30rpx;
  background: rgba(0, 0, 0, 0.5);
}

.btn-cancel, .btn-confirm {
  flex: 1;
  padding: 25rpx;
  font-size: 30rpx;
  border-radius: 12rpx;
  border: none;
}

.btn-cancel {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.btn-confirm {
  background: #52c41a;
  color: #fff;
}

/* 隐藏的 canvas 用于裁剪 */
.hidden-canvas {
  position: absolute;
  left: -9999rpx;
  top: -9999rpx;
  width: 200px;
  height: 60px;
}
</style>