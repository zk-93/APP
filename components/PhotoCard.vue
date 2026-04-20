<template>
	<view class="photo-card">
		<image :src="src" mode="aspectFill" class="img" @click="preview"></image>
		<view class="title">{{ title }}</view>
	</view>
</template>
<script setup>
const props = defineProps({ src: String, title: String })
const preview = () => uni.previewImage({ urls: [props.src] })
</script>
<style scss>
.photo-card{width:220rpx;margin:10rpx;}
.img{width:220rpx;height:220rpx;border-radius:8rpx;background:#eee;}
.title{font-size:24rpx;text-align:center;margin-top:10rpx;}
</style>