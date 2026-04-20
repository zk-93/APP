<template>
  <view class="card">
    <view class="title">验收归档</view>
    <view class="info">台区：{{area.areaName}}</view>
    
    <radio-group :value="status" @change="onStatusChange">
      <radio value="已验收">通过验收</radio>
      <radio value="未验收">未通过</radio>
    </radio-group>

    <button class="btn btn-primary" @click="submit">提交归档</button>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { onLoad } from '@dcloudio/uni-app'
import { showSuccess } from '@/utils/toast'

const store = useAreaStore()
const area = ref({})
const status = ref('已验收')
let areaId = ''

onLoad((options) => {
  areaId = options.areaId
  area.value = store.areaList.find(i => i.id == areaId)
})

const onStatusChange = (e) => {
  status.value = e.detail.value
}

const submit = () => {
  area.value.userList.forEach(i => i.checkStatus = status.value)
  store.refreshData()
  showSuccess('归档成功')
  setTimeout(() => uni.navigateBack(), 1500)
}
</script>