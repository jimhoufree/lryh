<template>
  <view class="container">
    <swiper class="swiper" :current="current" @change="onSwiperChange" indicator-dots :indicator-color="'#ccc'" :indicator-active-color="'#6B9FFF'">
      <!-- 第1屏 -->
      <swiper-item>
        <view class="slide">
          <text class="slide-icon">🛏️</text>
          <text class="slide-title">记录你的懒人生活</text>
          <text class="slide-desc">躺平、坐下、站立，三种状态随心切换</text>
          <text class="slide-desc">点击圆环开始计时，轻松记录每一天</text>
        </view>
      </swiper-item>

      <!-- 第2屏 -->
      <swiper-item>
        <view class="slide">
          <text class="slide-icon">🎯</text>
          <text class="slide-title">设定你的每日目标</text>
          <text class="slide-desc">自由调节躺平、坐下、站立的目标分钟数</text>
          <text class="slide-desc">达成目标后会有惊喜动画哦</text>
        </view>
      </swiper-item>

      <!-- 第3屏 -->
      <swiper-item>
        <view class="slide">
          <text class="slide-icon">📊</text>
          <text class="slide-title">查看你的懒人数据</text>
          <text class="slide-desc">每周柱状图、每月热力图</text>
          <text class="slide-desc">看看你这一周有多「懒」</text>
          <view class="start-btn" @click="startApp">
            <text>开始使用</text>
          </view>
        </view>
      </swiper-item>
    </swiper>

    <!-- 底部跳过按钮 -->
    <view class="bottom-actions">
      <view v-if="current < 2" class="skip-btn" @click="startApp">
        <text>跳过</text>
      </view>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      current: 0
    }
  },
  // 引导页是小程序的启动页：已引导过的用户直接进主页，不必每次冷启动都点“跳过”
  onLoad() {
    if (uni.getStorageSync('onboarding_done')) {
      uni.switchTab({ url: '/pages/index/index' })
    }
  },
  methods: {
    onSwiperChange(e) {
      this.current = e.detail.current
    },
    startApp() {
      uni.setStorageSync('onboarding_done', true)
      uni.switchTab({ url: '/pages/index/index' })
    }
  }
}
</script>

<style scoped>
.container {
  height: 100vh;
  background: linear-gradient(180deg, #f8f9fc 0%, #eef1f8 100%);
  display: flex;
  flex-direction: column;
}

.swiper {
  flex: 1;
  height: 100%;
}

.slide {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 0 80rpx 200rpx;
  box-sizing: border-box;
}

.slide-icon {
  font-size: 160rpx;
  display: block;
  margin-bottom: 60rpx;
}

.slide-title {
  font-size: 40rpx;
  font-weight: 700;
  color: #333;
  display: block;
  margin-bottom: 30rpx;
  text-align: center;
}

.slide-desc {
  font-size: 28rpx;
  color: #999;
  display: block;
  margin-bottom: 16rpx;
  text-align: center;
  line-height: 44rpx;
}

.start-btn {
  margin-top: 80rpx;
  width: 400rpx;
  height: 96rpx;
  background: linear-gradient(135deg, #6B9FFF 0%, #4a7dff 100%);
  border-radius: 48rpx;
  color: #fff;
  font-size: 32rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 30rpx rgba(107, 159, 255, 0.3);
}

.start-btn:active {
  transform: scale(0.98);
}

.bottom-actions {
  position: fixed;
  bottom: 80rpx;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
}

.skip-btn {
  padding: 20rpx 40rpx;
  font-size: 28rpx;
  color: #999;
}
</style>
