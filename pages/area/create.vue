<template>
  <view class="card">
    <view class="title">创建台区</view>
    
    <uni-forms>
      <uni-forms-item label="台区名称">
        <input v-model="form.areaName" placeholder="请输入台区名称" class="input" :disabled="isCreating" />
      </uni-forms-item>
      <uni-forms-item label="施工人员">
        <input v-model="form.builder" placeholder="请输入施工人员" class="input" :disabled="isCreating" />
      </uni-forms-item>
    </uni-forms>

    <button class="btn btn-primary" @click="saveArea" :disabled="isCreating">
      {{ isCreating ? '创建中...' : '创建台区' }}
    </button>
    
    <!-- 错误提示区域 -->
    <view v-if="errorMessage" class="error-box">
      <view class="error-text">{{ errorMessage }}</view>
      <view class="error-actions">
        <button class="btn-retry" @click="retryCreate">重试</button>
        <button class="btn-back" @click="goBack">返回首页</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { requestStoragePermission } from '@/utils/excelManager'
import { showSuccess, showError, showWarning } from '@/utils/toast'

const store = useAreaStore()
const form = ref({
  areaName: '',
  builder: ''
})

const isCreating = ref(false)
const errorMessage = ref('')

// 返回首页
const goBack = () => {
  uni.reLaunch({ url: '/pages/index/index' })
}

// 重试创建
const retryCreate = () => {
  errorMessage.value = ''
  saveArea()
}

// 创建台区
const saveArea = async () => {
  if(!form.value.areaName || !form.value.builder){
    return showWarning('请填写完整信息')
  }
  
  // 如果正在创建，不重复执行
  if (isCreating.value) {
    return
  }
  
  isCreating.value = true
  errorMessage.value = ''
  
  try {
    // 显示加载提示
    uni.showLoading({
      title: '正在创建台区...',
      mask: true
    })
    
    console.log('创建台区 - 开始请求存储权限')
    
    // 请求存储权限
    const hasPermission = await requestStoragePermission()
    if (!hasPermission) {
      console.error('创建台区 - 存储权限被拒绝')
      uni.hideLoading()
      errorMessage.value = '需要存储权限才能创建Excel文件，请在系统设置中授权'
      isCreating.value = false
      return
    }
    
    console.log('创建台区 - 权限已获取，开始创建Excel')
    
    // 调用store创建台区（会自动创建Excel文件）
    const newArea = await store.addArea(form.value)
    
    console.log('创建台区 - Excel创建成功:', newArea)
    
    // 关闭加载提示
    uni.hideLoading()
    isCreating.value = false
    
    // 显示成功提示
    showSuccess('台区创建成功')
    
    // 延迟后跳转到首页
    setTimeout(() => {
      uni.reLaunch({
        url: '/pages/index/index'
      })
    }, 1500)
    
  } catch (error) {
    console.error('创建台区失败:', error)
    uni.hideLoading()
    isCreating.value = false
    
    // 显示错误信息和重试选项
    const errMsg = error.message || '未知错误'
    if (errMsg.includes('超时')) {
      errorMessage.value = '文件保存超时，可能是存储权限问题。请点击重试，或检查系统设置中的存储权限。'
    } else if (errMsg.includes('权限')) {
      errorMessage.value = '存储权限异常，请在系统设置中允许应用访问存储空间。'
    } else {
      errorMessage.value = '创建失败: ' + errMsg
    }
  }
}
</script>

<style scoped>
.input {
  border: 1px solid #eee;
  padding: 20rpx;
  border-radius: 8rpx;
}
.title {
  font-size: 32rpx;
  font-weight: bold;
  margin-bottom: 20rpx;
}
.error-box {
  margin-top: 30rpx;
  padding: 30rpx;
  background: #fff5f5;
  border: 1px solid #ffcccc;
  border-radius: 12rpx;
}
.error-text {
  color: #cc0000;
  font-size: 28rpx;
  line-height: 1.6;
  margin-bottom: 20rpx;
}
.error-actions {
  display: flex;
  gap: 20rpx;
}
.btn-retry {
  flex: 1;
  background: #007aff;
  color: #fff;
  font-size: 28rpx;
  padding: 16rpx 0;
  border-radius: 8rpx;
  border: none;
}
.btn-back {
  flex: 1;
  background: #999;
  color: #fff;
  font-size: 28rpx;
  padding: 16rpx 0;
  border-radius: 8rpx;
  border: none;
}
.btn-primary:disabled {
  opacity: 0.6;
}
</style>
