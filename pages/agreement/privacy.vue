<template>
  <view class="container">
    <view class="content">
      <text class="title">隐私政策</text>
      <text class="update-date">更新日期：2026年7月17日</text>

      <text class="section-title">一、我们收集的信息</text>
      <text class="body-text">懒人圆环是一款生活记录工具，我们仅收集以下必要信息：</text>
      <text class="body-text">1. 微信登录凭证（OpenID）：用于识别您的身份，实现数据云端同步。</text>
      <text class="body-text">2. 使用数据：您记录的各状态时长（躺平、坐下、站立）和目标设置，用于提供统计分析与进度展示。</text>
      <text class="body-text">3. 设备信息：设备型号、操作系统版本，用于优化兼容性。</text>

      <text class="section-title">二、我们如何使用信息</text>
      <text class="body-text">1. 为您提供圆环计时、目标追踪、历史统计等核心功能。</text>
      <text class="body-text">2. 将您的数据同步至云端，保障换设备后可恢复。</text>
      <text class="body-text">3. 用于产品优化与异常问题排查。</text>
      <text class="body-text">我们不会将您的数据用于任何未经您授权的用途。</text>

      <text class="section-title">三、数据存储与安全</text>
      <text class="body-text">1. 您的数据存储在 Supabase 云服务器上，采用行业标准加密传输。</text>
      <text class="body-text">2. 我们采取合理的安全措施保护您的数据，防止未经授权的访问、修改或泄露。</text>

      <text class="section-title">四、您对数据拥有的权利</text>
      <text class="body-text">1. 您可以在「设置」页面查看和修改您的目标数据。</text>
      <text class="body-text">2. 您可以随时停止使用本小程序，您的数据将被妥善删除。</text>
      <text class="body-text">3. 如需导出或删除您的全部数据，请联系我们。</text>

      <text class="section-title">五、第三方服务</text>
      <text class="body-text">本小程序使用以下第三方服务：</text>
      <text class="body-text">1. 微信开放平台（提供登录服务）</text>
      <text class="body-text">2. Supabase（提供数据存储服务）</text>
      <text class="body-text">以上服务的隐私政策请参考各自官方文档。</text>

      <text class="section-title">六、隐私政策的更新</text>
      <text class="body-text">我们可能会适时更新本隐私政策。更新后会在小程序内显著位置提示。</text>

      <text class="section-title">七、联系我们</text>
      <text class="body-text">如有任何问题或建议，请通过以下方式联系我们：</text>
      <text class="body-text">邮箱：support@lazy-rings.com</text>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {}
  }
}
</script>

<style scoped>
.container {
  min-height: 100vh;
  background: #f8f9fc;
  padding: 30rpx 40rpx 80rpx;
  box-sizing: border-box;
}

.content {
  background: #fff;
  border-radius: 20rpx;
  padding: 40rpx 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.title {
  font-size: 40rpx;
  font-weight: 700;
  color: #333;
  display: block;
  text-align: center;
  margin-bottom: 16rpx;
}

.update-date {
  font-size: 24rpx;
  color: #999;
  display: block;
  text-align: center;
  margin-bottom: 50rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  display: block;
  margin-top: 40rpx;
  margin-bottom: 16rpx;
}

.body-text {
  font-size: 28rpx;
  color: #666;
  line-height: 48rpx;
  display: block;
}
</style>
