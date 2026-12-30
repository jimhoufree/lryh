<template>
  <view class="container">
    <view class="content">
      <text class="title">用户协议</text>
      <text class="update-date">更新日期：2026年7月17日</text>

      <text class="section-title">一、协议说明</text>
      <text class="body-text">欢迎使用懒人圆环！本协议是您与懒人圆环开发团队之间关于使用本小程序服务所订立的协议。请您仔细阅读以下条款，使用懒人圆环即表示您已充分阅读、理解并同意本协议的全部内容。</text>

      <text class="section-title">二、服务内容</text>
      <text class="body-text">懒人圆环是一款生活方式记录工具，提供以下服务：</text>
      <text class="body-text">1. 圆环计时：记录每日躺平、坐下、站立三种状态的时长。</text>
      <text class="body-text">2. 目标管理：设置个性化的每日状态目标。</text>
      <text class="body-text">3. 数据统计：查看周/月维度的历史数据与趋势。</text>
      <text class="body-text">4. 成就分享：达成目标后生成分享图片。</text>

      <text class="section-title">三、用户行为规范</text>
      <text class="body-text">您在使用懒人圆环时应遵守以下规范：</text>
      <text class="body-text">1. 遵守中华人民共和国相关法律法规。</text>
      <text class="body-text">2. 不得利用本小程序从事任何违法违规活动。</text>
      <text class="body-text">3. 不得干扰本小程序的正常运营。</text>

      <text class="section-title">四、知识产权</text>
      <text class="body-text">懒人圆环的名称、图标、界面设计、代码等知识产权归开发团队所有。未经授权，不得复制、修改或传播。</text>

      <text class="section-title">五、免责声明</text>
      <text class="body-text">1. 懒人圆环仅为生活记录工具，不构成任何医疗建议。</text>
      <text class="body-text">2. 因不可抗力、网络故障等原因导致的服务中断，我们不承担责任。</text>
      <text class="body-text">3. 我们有权根据需要修改本协议，修改后在小程序内公告。</text>

      <text class="section-title">六、服务终止</text>
      <text class="body-text">如您违反本协议，我们有权暂停或终止您的服务。您也可以随时停止使用本小程序。</text>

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
