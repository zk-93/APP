<template>
  <view class="card">
    <view class="title">台区：{{area.areaName}}</view>
    <view class="info">施工人员：{{area.builder}}</view>
    <view class="info">用户数量：{{area.userList.length}}户</view>

    <!-- 创建用户按钮 -->
    <button class="btn btn-primary add-btn" @click="showDialog = true">+ 创建新用户</button>

    <!-- 自定义弹窗（全端兼容，无任何API报错） -->
    <view class="dialog-mask" v-if="showDialog" @click="showDialog = false">
      <view class="dialog-box" @click.stop>
        <view class="dialog-title">创建用户</view>
        <input 
          v-model="userName" 
          class="dialog-input" 
          placeholder="请输入用户姓名"
        />
        <view class="dialog-btns">
          <button class="btn cancel" @click="closeDialog">取消</button>
          <button class="btn confirm" @click="confirmAddUser">确定</button>
        </view>
      </view>
    </view>

    <!-- 用户列表 -->
    <view class="user-list">
      <view class="user-item" v-for="item in area.userList" :key="item.id" @click="goUser(item)">
        <text class="user-name">{{item.userName}}</text>
        <text class="user-status">{{getFlowStatus(item.flowStatus)}}</text>
      </view>
      <view class="empty" v-if="!area.userList.length">暂无用户，点击上方创建</view>
    </view>

  </view>
</template>

<script setup>
import { ref } from 'vue'
import { useAreaStore } from '@/store/areaStore'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { showSuccess, showError, showWarning } from '@/utils/toast'

const store = useAreaStore()
const area = ref({ userList: [] })
// 弹窗变量
const showDialog = ref(false)
const userName = ref('')
let areaId = ''

onLoad((options) => {
  areaId = options.areaId
  area.value = store.areaList.find(i => i.id == areaId) || { userList: [] }
})

// 每次显示页面时刷新数据（实时同步状态）
onShow(() => {
  refreshAreaData()
})

// 刷新台区数据
const refreshAreaData = () => {
  area.value = store.areaList.find(i => i.id == areaId) || { userList: [] }
}

// 关闭弹窗
const closeDialog = () => {
  showDialog.value = false
  userName.value = ''
}

// 确认创建用户（核心，无任何报错API）
const confirmAddUser = () => {
  if(!userName.value.trim()){
    showWarning('请输入用户姓名')
    return
  }
  // 创建用户
  store.addUser(areaId, userName.value.trim())
  // 刷新页面数据
  area.value = store.areaList.find(i => i.id == areaId)
  closeDialog()
  showSuccess('创建成功')
}

// 跳转用户详情
const goUser = (item) => uni.navigateTo({ 
  url: `/pages/user/detail?areaId=${areaId}&userId=${item.id}` 
})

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
</script>

<style scoped>
.title{font-size:34rpx;font-weight:bold;margin-bottom:15rpx;}
.info{font-size:26rpx;color:#666;margin:8rpx 0;}
.add-btn{margin:20rpx 0;}

.user-list{margin-top:20rpx;}
.user-item{
  display:flex;justify-content:space-between;
  padding:25rpx;background:#fff;border-radius:8rpx;margin-bottom:10rpx;
}
.user-name{font-size:28rpx;}
.user-status{font-size:24rpx;color:#1677ff;}
.empty{text-align:center;padding:50rpx 0;color:#999;}

/* 弹窗样式 */
.dialog-mask{
  position:fixed;top:0;left:0;right:0;bottom:0;
  background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:999;
}
.dialog-box{width:600rpx;background:#fff;border-radius:16rpx;padding:40rpx;}
.dialog-title{text-align:center;font-size:32rpx;margin-bottom:30rpx;}
.dialog-input{border:1rpx solid #eee;padding:20rpx;border-radius:8rpx;margin-bottom:30rpx;}
.dialog-btns{display:flex;gap:20rpx;}
.dialog-btns button{flex:1;}
.cancel{background:#f5f5f5;}
.confirm{background:#1677ff;color:#fff;}
</style>