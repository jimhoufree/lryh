<template>
  <view class="container">
    <view class="header">
      <text class="title">注册账号</text>
      <text class="subtitle">创建你的懒人圆环账号</text>
    </view>

    <view class="form-container">
      <view class="input-group">
        <text class="input-label">邮箱</text>
        <input 
          class="input-field" 
          type="text" 
          v-model="form.email"
          placeholder="请输入邮箱"
        />
      </view>
      <view class="input-group">
        <text class="input-label">密码</text>
        <input 
          class="input-field" 
          type="password" 
          v-model="form.password"
          placeholder="请输入密码（至少6位）"
        />
      </view>
      <view class="input-group">
        <text class="input-label">确认密码</text>
        <input 
          class="input-field" 
          type="password" 
          v-model="form.confirmPassword"
          placeholder="请再次输入密码"
        />
      </view>
      <view class="agreement" @click="agreeChecked = !agreeChecked">
        <view class="checkbox" :class="{ checked: agreeChecked }">
          <text v-if="agreeChecked">✓</text>
        </view>
        <text class="agreement-text">
          注册即表示同意
          <text class="link" @click.stop="goAgreement('terms')">《用户协议》</text>
          和
          <text class="link" @click.stop="goAgreement('privacy')">《隐私政策》</text>
        </text>
      </view>
      <button class="register-btn" @click="register">注册</button>
    </view>

    <view class="login-link" @click="goLogin">
      <text>已有账号？去登录</text>
    </view>
  </view>
</template>

<script>
import { supabase } from '@/utils/supabase.js'

export default {
  data() {
    return {
      form: {
        email: '',
        password: '',
        confirmPassword: ''
      },
      agreeChecked: false
    }
  },
  methods: {
    async register() {
      if (!this.agreeChecked) {
        uni.showToast({ title: '请先同意用户协议和隐私政策', icon: 'none' })
        return
      }

      if (!this.form.email || !this.form.password) {
        uni.showToast({ title: '请填写完整信息', icon: 'none' })
        return
      }

      if (this.form.password.length < 6) {
        uni.showToast({ title: '密码至少6位', icon: 'none' })
        return
      }

      if (this.form.password !== this.form.confirmPassword) {
        uni.showToast({ title: '两次密码不一致', icon: 'none' })
        return
      }

      uni.showLoading({ title: '注册中...' })

      try {
        const { data, error } = await supabase.auth.signUp({
          email: this.form.email,
          password: this.form.password
        })

        if (error) throw error

        uni.hideLoading()
        
        // 检查是否需要邮箱验证
        if (data.user && !data.session) {
          uni.showModal({
            title: '注册成功',
            content: '请查收邮箱验证邮件，验证后即可登录',
            showCancel: false,
            success: () => {
              uni.navigateBack()
            }
          })
        } else {
          uni.showToast({ title: '注册成功，请登录', icon: 'success' })
          setTimeout(() => {
            uni.navigateBack()
          }, 1500)
        }
      } catch (error) {
        uni.hideLoading()
        console.error('注册错误:', error)
        uni.showToast({ 
          title: error.msg || error.message || '注册失败', 
          icon: 'none',
          duration: 3000
        })
      }
    },

    goLogin() {
      uni.navigateBack()
    },

    goAgreement(type) {
      const pages = {
        terms: '/pages/agreement/terms',
        privacy: '/pages/agreement/privacy'
      }
      uni.navigateTo({ url: pages[type] })
    }
  }
}
</script>

<style scoped>
.agreement {
  display: flex;
  align-items: center;
  margin-bottom: 30rpx;
}

.checkbox {
  width: 36rpx;
  height: 36rpx;
  border: 2rpx solid #ccc;
  border-radius: 8rpx;
  margin-right: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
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
.container {
  min-height: 100vh;
  background: linear-gradient(180deg, #f8f9fc 0%, #eef1f8 100%);
  padding: 80rpx 60rpx;
  box-sizing: border-box;
}

.header {
  text-align: center;
  margin-bottom: 80rpx;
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

.form-container {
  background: #fff;
  border-radius: 24rpx;
  padding: 40rpx;
  margin-bottom: 40rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.input-group {
  margin-bottom: 32rpx;
}

.input-label {
  font-size: 28rpx;
  color: #333;
  margin-bottom: 16rpx;
  display: block;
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

.register-btn {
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

.login-link {
  text-align: center;
  font-size: 26rpx;
  color: #6B9FFF;
}
</style>
