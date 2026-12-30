<script>
import { supabase, isLoggedIn } from '@/utils/supabase.js'

export default {
  globalData: {
    // 静默微信登录的 Promise：首页启动时等它结束再判断登录态，避免竞态
    silentLoginPromise: null
  },
  onLaunch: function() {
    console.log('App Launch')
    // 静默微信登录：用户无感知
    this.globalData.silentLoginPromise = this.silentWechatLogin()
  },
  onShow: function() {
    console.log('App Show')
  },
  onHide: function() {
    console.log('App Hide')
  },
  methods: {
    async silentWechatLogin() {
      // 仅在微信小程序环境执行
      // #ifndef MP-WEIXIN
      return
      // #endif

      // #ifdef MP-WEIXIN
      // 已登录则跳过
      if (isLoggedIn()) {
        console.log('[静默登录] 已有登录态，跳过')
        return
      }

      try {
        // 先要求用户同意隐私协议（微信强制要求）
        // 已授权过时微信会直接返回成功、不再弹窗，所以每次都调用，
        // 这样用户撤销授权或隐私协议更新后仍能重新弹出
        await new Promise((resolve, reject) => {
          wx.requirePrivacyAuthorize({
            success: resolve,
            fail: reject
          })
        })

        const { code } = await new Promise((resolve, reject) => {
          wx.login({
            success: resolve,
            fail: reject
          })
        })

        if (!code) {
          console.log('[静默登录] 未获取到 code')
          return
        }

        const { data, error } = await supabase.auth.signInWithWechat(code)
        if (error) {
          console.log('[静默登录] 失败:', error.message)
          return
        }

        console.log('[静默登录] 成功:', data.user?.id)
      } catch (e) {
        // 静默失败，不打扰用户
        console.log('[静默登录] 异常:', e.message || e)
      }
      // #endif
    }
  }
}
</script>

<style>
/* 全局样式 */
page {
  background: linear-gradient(180deg, #f8f9fc 0%, #eef1f8 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
}

.container {
  min-height: 100vh;
  padding: 40rpx 30rpx;
  box-sizing: border-box;
}
</style>
