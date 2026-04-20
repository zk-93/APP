<script setup>
import { onLaunch } from '@dcloudio/uni-app'
onLaunch(() => {
	console.log('APP启动成功')
})
</script>
<style lang="scss">
:root {
	--primary: #1677ff;
	--white: #fff;
	--gray: #f5f5f5;
	--dark: #333;
}
page {
	background-color: var(--gray);
	font-family: "PingFang SC", "Microsoft YaHei";
}
.btn {
	border-radius: 8px;
	margin: 10rpx;
}
.btn-primary {
	background-color: var(--primary) !important;
	color: #fff !important;
	border: none;
}
.card {
	background: var(--white);
	border-radius: 12rpx;
	padding: 20rpx;
	margin: 20rpx;
	box-shadow: 0 2rpx 10rpx rgba(0,0,0,0.05);
}
</style>