<template>
  <view class="container">
    <!-- 品牌区 -->
    <view class="header">
      <text class="logo">🛏️</text>
      <text class="title">懒人圆环</text>
      <text class="subtitle">记录你的悠闲生活</text>
    </view>

    <!-- 主操作区 -->
    <view class="main-area">
      <!-- 微信一键登录 -->
      <button 
        class="wechat-btn"
        :loading="wechatLoading"
        @click="handleWechatLogin"
      >
        <text class="wechat-icon">💬</text>
        <text>微信一键登录</text>
      </button>

      <!-- 其他登录方式 -->
      <view class="other-login" @click="showAccountLogin = true">
        <text>其他方式登录</text>
      </view>

      <!-- 账号密码登录（折叠） -->
      <view v-if="showAccountLogin" class="account-form">
        <view class="input-group">
          <input 
            class="input-field" 
            type="text" 
            v-model="accountForm.username"
            placeholder="请输入账号/邮箱"
          />
        </view>
        <view class="input-group">
          <input 
            class="input-field" 
            type="password" 
            v-model="accountForm.password"
            placeholder="请输入密码"
          />
        </view>
        <button class="login-btn" @click="accountLogin" :loading="accountLoading">登录</button>
        <view class="forgot-link" @click="forgotPassword">
          <text>忘记密码？</text>
        </view>
      </view>
    </view>

    <!-- 注册入口 -->
    <view class="register-link" @click="goRegister">
      <text>没有账号？去注册</text>
    </view>

    <!-- 协议 -->
    <view class="agreement">
      <view class="checkbox-wrapper" @click="agreeChecked = !agreeChecked">
        <view class="checkbox" :class="{ checked: agreeChecked }">
          <text v-if="agreeChecked">✓</text>
        </view>
      </view>
      <text class="agreement-text">
        登录即表示同意
        <text class="link" @click.stop="goAgreement('terms')">《用户协议》</text>
        和
        <text class="link" @click.stop="goAgreement('privacy')">《隐私政策》</text>
      </text>
    </view>
  </view>
</template>

<script>
import { supabase } from '@/utils/supabase.js'

export default {
  data() {
    return {
      wechatLoading: false,
      accountLoading: false,
      showAccountLogin: false,
      agreeChecked: false,
      accountForm: {
        username: '',
        password: ''
      }
    }
  },
  methods: {
    // 微信一键登录
    async handleWechatLogin() {
      if (!this.checkAgreement()) return

      this.wechatLoading = true

      try {
        // #ifdef MP-WEIXIN

        // 第一步：隐私授权（已授权过时微信会直接返回成功，不会重复弹窗）
        try {
          await new Promise((resolve, reject) => {
            wx.requirePrivacyAuthorize({
              success: resolve,
              fail: reject
            })
          })
        } catch (privacyErr) {
          console.error('[隐私授权] 失败:', JSON.stringify(privacyErr))
          // 隐私授权失败不影响继续尝试（部分 SDK 版本已授权时调用会报错）
        }

        // 第二步：获取微信 code
        const { code } = await new Promise((resolve, reject) => {
          wx.login({
            success: resolve,
            fail: reject
          })
        })

        if (!code) {
          throw new Error('获取微信 code 失败（code 为空）')
        }

        console.log('[微信登录] code 获取成功，调用 Edge Function...')
        const { data, error } = await supabase.auth.signInWithWechat(code)
        if (error) throw error

        this.loginSuccess(data.user)
        // #endif

        // #ifndef MP-WEIXIN
        uni.showToast({ title: '请在微信小程序中使用', icon: 'none' })
        this.wechatLoading = false
        // #endif
      } catch (error) {
        this.wechatLoading = false
        console.error('[微信登录] 完整错误对象:', JSON.stringify(error))
        // 用弹窗显示：失败原因可能较长（如微信接口返回的具体错误），提示条会截断
        this.showLoginError(error.message || error.errMsg || '登录失败，请重试')
      }
    },

    // 登录失败提示
    showLoginError(message) {
      uni.showModal({
        title: '登录失败',
        content: message,
        showCancel: false
      })
    },

    // 账号密码登录（兜底）
    async accountLogin() {
      if (!this.checkAgreement()) return

      const { username, password } = this.accountForm
      if (!username || !password) {
        uni.showToast({ title: '请填写完整信息', icon: 'none' })
        return
      }

      this.accountLoading = true

      try {
        const { data, error } = await supabase.auth.signInWithPassword(username, password)
        if (error) throw error

        this.loginSuccess(data.user)
      } catch (error) {
        this.accountLoading = false
        const msg = error.message || '登录失败'
        this.showLoginError(/Invalid login credentials/i.test(msg) ? '邮箱或密码不正确' : msg)
      }
    },

    // 找回密码：发送重置密码邮件
    forgotPassword() {
      uni.showModal({
        title: '找回密码',
        editable: true,
        placeholderText: '请输入注册时的邮箱',
        content: this.accountForm.username || '',
        success: async (res) => {
          if (!res.confirm) return
          const email = (res.content || '').trim()
          if (!email) {
            uni.showToast({ title: '请输入邮箱', icon: 'none' })
            return
          }
          uni.showLoading({ title: '发送中...' })
          const { error } = await supabase.auth.resetPasswordForEmail(email)
          uni.hideLoading()
          if (error) {
            uni.showToast({ title: error.message || '发送失败，请稍后重试', icon: 'none', duration: 4000 })
            return
          }
          uni.showToast({ title: '如果该邮箱已注册，重置邮件已发送', icon: 'none', duration: 4000 })
        }
      })
    },

    // 检查协议
    checkAgreement() {
      if (!this.agreeChecked) {
        uni.showToast({ title: '请先同意用户协议', icon: 'none' })
        return false
      }
      return true
    },

    // 登录成功
    loginSuccess(user) {
      uni.hideLoading()

      uni.setStorageSync('userInfo', user)
      uni.setStorageSync('isLoggedIn', true)

      uni.showToast({ title: '登录成功', icon: 'success' })

      setTimeout(() => {
        uni.switchTab({ url: '/pages/index/index' })
      }, 1000)
    },

    // 查看协议页面
    goAgreement(type) {
      const pages = {
        terms: '/pages/agreement/terms',
        privacy: '/pages/agreement/privacy'
      }
      uni.navigateTo({ url: pages[type] })
    },

    // 跳转注册
    goRegister() {
      uni.navigateTo({ url: '/pages/register/register' })
    }
  }
}
</script>

<style scoped>
.container {
  min-height: 100vh;
  background: linear-gradient(180deg, #f8f9fc 0%, #eef1f8 100%);
  padding: 120rpx 60rpx 80rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.header {
  text-align: center;
  margin-bottom: 120rpx;
}

.logo {
  font-size: 120rpx;
  display: block;
  margin-bottom: 20rpx;
}

.title {
  font-size: 48rpx;
  font-weight: 700;
  color: #333;
  display: block;
}

.subtitle {
  font-size: 28rpx;
  color: #999;
  margin-top: 16rpx;
  display: block;
}

.main-area {
  width: 100%;
  max-width: 600rpx;
}

/* 微信按钮 */
.wechat-btn {
  width: 100%;
  height: 100rpx;
  background: #07c160;
  border-radius: 50rpx;
  color: #fff;
  font-size: 32rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  border: none;
  box-shadow: 0 8rpx 24rpx rgba(7, 193, 96, 0.3);
}

.wechat-btn:active {
  transform: scale(0.98);
}

.wechat-icon {
  font-size: 40rpx;
}

/* 其他登录方式 */
.other-login {
  text-align: center;
  margin-top: 40rpx;
  font-size: 26rpx;
  color: #999;
}

/* 账号密码表单 */
.account-form {
  margin-top: 40rpx;
  background: #fff;
  border-radius: 24rpx;
  padding: 40rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.input-group {
  margin-bottom: 24rpx;
}

.input-field {
  width: 100%;
  height: 88rpx;
  background: #f5f7fa;
  border-radius: 16rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.login-btn {
  width: 100%;
  height: 96rpx;
  background: linear-gradient(135deg, #6B9FFF 0%, #4a7dff 100%);
  border-radius: 48rpx;
  color: #fff;
  font-size: 32rpx;
  font-weight: 600;
  margin-top: 20rpx;
  border: none;
}

.login-btn:active {
  transform: scale(0.98);
}

/* 忘记密码 */
.forgot-link {
  text-align: center;
  margin-top: 20rpx;
  font-size: 24rpx;
  color: #6B9FFF;
}

/* 注册链接 */
.register-link {
  text-align: center;
  margin-top: 30rpx;
  font-size: 26rpx;
  color: #6B9FFF;
}

/* 协议 */
.agreement {
  position: fixed;
  bottom: 60rpx;
  left: 60rpx;
  right: 60rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.checkbox-wrapper {
  margin-right: 16rpx;
}

.checkbox {
  width: 36rpx;
  height: 36rpx;
  border: 2rpx solid #ddd;
  border-radius: 8rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  color: #fff;
}

.checkbox.checked {
  background: #6B9FFF;
  border-color: #6B9FFF;
}

.agreement-text {
  font-size: 24rpx;
  color: #999;
}

.link {
  color: #6B9FFF;
}
</style>
