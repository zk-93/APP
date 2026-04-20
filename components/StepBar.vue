<template>
	<view class="step-bar">
		<view class="step-item" v-for="(item, index) in list" :key="index">
			<view class="step-num" :class="{ active: index <= current }">{{ index + 1 }}</view>
			<view class="step-name" :class="{ active: index <= current }">{{ item }}</view>
			<view class="step-line" v-if="index < list.length - 1" :class="{ active: index < current }"></view>
		</view>
	</view>
</template>
<script setup>
defineProps({ current: Number, list: Array })
</script>
<style scss>
.step-bar{display:flex;align-items:center;padding:30rpx;}
.step-item{flex:1;text-align:center;}
.step-num{width:60rpx;height:60rpx;border-radius:50%;background:#ccc;color:#fff;line-height:60rpx;margin:0 auto;}
.step-num.active{background:#1677ff;}
.step-name{font-size:24rpx;margin-top:10rpx;color:#666;}
.step-name.active{color:#1677ff;}
.step-line{height:4rpx;background:#ccc;margin:-40rpx auto 0; width:80%;}
.step-line.active{background:#1677ff;}
</style>