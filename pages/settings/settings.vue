<template>
  <view class="container">
    <view class="header">
      <text class="title">设置目标</text>
      <text class="subtitle">设置每天的懒人目标</text>
    </view>

    <!-- 躺平目标 -->
    <view class="goal-card">
      <view class="goal-header">
        <text class="goal-icon">🛏️</text>
        <text class="goal-title">躺平目标</text>
        <text class="goal-value">{{ formatTime(goals.lying) }}</text>
      </view>
      <view class="presets">
        <view 
          v-for="(preset, index) in presets" 
          :key="index"
          class="preset-btn"
          :class="{ active: goals.lying === preset.value }"
          @click="setPreset('lying', preset.value)"
        >
          {{ preset.label }}
        </view>
      </view>
      <slider 
        :min="60" 
        :max="1440" 
        :step="30"
        :value="goals.lying"
        activeColor="#6B9FFF"
        backgroundColor="#E8F0FF"
        block-color="#6B9FFF"
        block-size="20"
        @change="(e) => onSliderChange('lying', e)"
      />
    </view>

    <!-- 坐下目标 -->
    <view class="goal-card">
      <view class="goal-header">
        <text class="goal-icon">🪑</text>
        <text class="goal-title">坐下目标</text>
        <text class="goal-value">{{ formatTime(goals.sitting) }}</text>
      </view>
      <view class="presets">
        <view 
          v-for="(preset, index) in presets" 
          :key="index"
          class="preset-btn"
          :class="{ active: goals.sitting === preset.value }"
          @click="setPreset('sitting', preset.value)"
        >
          {{ preset.label }}
        </view>
      </view>
      <slider 
        :min="60" 
        :max="1440" 
        :step="30"
        :value="goals.sitting"
        activeColor="#FF8C42"
        backgroundColor="#FFE8D6"
        block-color="#FF8C42"
        block-size="20"
        @change="(e) => onSliderChange('sitting', e)"
      />
    </view>

    <!-- 站立目标 -->
    <view class="goal-card">
      <view class="goal-header">
        <text class="goal-icon">🧍</text>
        <text class="goal-title">站立目标</text>
        <text class="goal-value">{{ formatTime(goals.standing) }}</text>
      </view>
      <view class="presets">
        <view 
          v-for="(preset, index) in standingPresets" 
          :key="index"
          class="preset-btn standing-preset"
          :class="{ active: goals.standing === preset.value }"
          @click="setPreset('standing', preset.value)"
        >
          {{ preset.label }}
        </view>
      </view>
      <slider 
        :min="30" 
        :max="480" 
        :step="30"
        :value="goals.standing"
        activeColor="#5BC046"
        backgroundColor="#D6FFE0"
        block-color="#5BC046"
        block-size="20"
        @change="(e) => onSliderChange('standing', e)"
      />
    </view>

    <view class="save-btn" @click="saveGoalsAndBack">
      <text>保存设置</text>
    </view>

    <!-- 账号管理 -->
    <view class="account-section">
      <text class="section-title">账号管理</text>
      <view class="delete-account-btn" @click="showDeleteConfirm">
        <text>注销账号</text>
      </view>
      <text class="delete-hint">注销后所有数据将被永久删除，不可恢复</text>
    </view>

    <!-- 注销确认弹窗 -->
    <view class="modal-overlay" v-if="deleteModalVisible" @click="hideDeleteModal">
      <view class="delete-modal" @click.stop>
        <text class="modal-title">⚠️ 确认注销账号</text>
        <text class="modal-desc">此操作不可逆，将永久删除你的全部数据：</text>
        <text class="modal-desc">• 所有历史记录</text>
        <text class="modal-desc">• 目标设置</text>
        <text class="modal-desc">• 账号信息</text>
        <text class="modal-desc confirm-text">请输入「确认注销」以继续：</text>
        <input class="confirm-input" v-model="deleteConfirmText" placeholder="确认注销" />
        <view class="delete-actions">
          <view class="delete-cancel" @click="hideDeleteModal">取消</view>
          <view 
            class="delete-confirm" 
            :class="{ disabled: deleteConfirmText !== '确认注销' }"
            @click="deleteAccount"
          >
            确认注销
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { supabase, getCurrentUser } from '@/utils/supabase.js'
import { formatMinutes, loadUserGoals } from '@/utils/helpers.js'

export default {
  data() {
    return {
      userInfo: null,
      deleteModalVisible: false,
      deleteConfirmText: '',
      goals: {
        lying: 480,
        sitting: 480,
        standing: 120
      },
      presets: [
        { label: '4小时', value: 240 },
        { label: '6小时', value: 360 },
        { label: '8小时', value: 480 },
        { label: '10小时', value: 600 },
        { label: '12小时', value: 720 }
      ],
      // 站立目标上限是 8 小时，预设单独一组，避免出现超出滑块范围的选项
      standingPresets: [
        { label: '1小时', value: 60 },
        { label: '2小时', value: 120 },
        { label: '3小时', value: 180 },
        { label: '4小时', value: 240 },
        { label: '6小时', value: 360 }
      ]
    }
  },
  async onLoad() {
    this.userInfo = await getCurrentUser()
    if (!this.userInfo) {
      this.userInfo = uni.getStorageSync('userInfo')
    }
    await this.loadGoals()
  },
  methods: {
    async loadGoals() {
      this.goals = await loadUserGoals(supabase, this.userInfo)
    },

    async saveGoals() {
      // 保存到本地
      uni.setStorageSync('goals', this.goals)

      // 同步到服务器
      if (this.userInfo) {
        try {
          await supabase
            .from('user_goals')
            .upsert({
              user_id: this.userInfo.id,
              lying_goal: this.goals.lying,
              sitting_goal: this.goals.sitting,
              standing_goal: this.goals.standing,
              updated_at: new Date().toISOString()
            }, {
              onConflict: 'user_id'
            })
            .execute()
          uni.showToast({
            title: '保存成功',
            icon: 'success'
          })
        } catch (e) {
          console.log('同步到服务器失败', e)
          uni.showToast({
            title: '保存成功（本地）',
            icon: 'success'
          })
        }
      } else {
        uni.showToast({
          title: '保存成功',
          icon: 'success'
        })
      }
      return true
    },

    onSliderChange(type, e) {
      const value = parseInt(e.detail.value)
      this.goals[type] = value
    },

    setPreset(type, value) {
      this.goals[type] = value
    },

    // 等保存（含云端同步）完成后再返回，避免网络慢时用户离开后才知道结果
    async saveGoalsAndBack() {
      await this.saveGoals()
      setTimeout(() => {
        uni.navigateBack()
      }, 800)
    },

    formatTime(minutes) {
      return formatMinutes(minutes, false)
    },

    // 账号注销
    showDeleteConfirm() {
      this.deleteConfirmText = ''
      this.deleteModalVisible = true
    },

    hideDeleteModal() {
      this.deleteModalVisible = false
    },

    async deleteAccount() {
      if (this.deleteConfirmText !== '确认注销') return

      uni.showLoading({ title: '注销中...' })

      try {
        // 注销必须由服务端（service_role）删除 auth.users 本体，
        // 前端直接删业务表会被 RLS 中的 user_openid 部分拒绝，故统一走 Edge Function
        await supabase.auth.deleteAccount()

        // 登出（清 session，服务端 session 已随用户删除失效）
        try { await supabase.auth.signOut() } catch (e) { /* 用户已删除，忽略登出报错 */ }

        // 清除本地所有缓存
        uni.clearStorageSync()

        uni.hideLoading()
        this.deleteModalVisible = false
        uni.showToast({ title: '账号已注销', icon: 'success' })

        setTimeout(() => {
          uni.redirectTo({ url: '/pages/login/login' })
        }, 1000)
      } catch (e) {
        uni.hideLoading()
        console.error('注销失败:', e)
        uni.showToast({ title: e.message || '注销失败，请重试', icon: 'none', duration: 4000 })
      }
    }
  }
}
</script>

<style scoped>
.container {
  min-height: 100vh;
  background: linear-gradient(180deg, #f8f9fc 0%, #eef1f8 100%);
  padding: 40rpx 30rpx;
  box-sizing: border-box;
}

.header {
  text-align: center;
  margin-bottom: 40rpx;
}

.title {
  font-size: 40rpx;
  font-weight: 700;
  color: #333;
  display: block;
}

.subtitle {
  font-size: 26rpx;
  color: #999;
  margin-top: 10rpx;
  display: block;
}

.goal-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 30rpx;
  margin-bottom: 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.goal-header {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.goal-icon {
  font-size: 40rpx;
  margin-right: 16rpx;
}

.goal-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  flex: 1;
}

.goal-value {
  font-size: 28rpx;
  color: #6B9FFF;
  font-weight: 600;
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.preset-btn {
  padding: 12rpx 24rpx;
  background: #f5f7fa;
  border-radius: 30rpx;
  font-size: 24rpx;
  color: #666;
}

.preset-btn.active {
  background: #6B9FFF;
  color: #fff;
}

.preset-btn.standing-preset.active {
  background: #5BC046;
}

.save-btn {
  background: linear-gradient(135deg, #6B9FFF 0%, #4a7dff 100%);
  color: #fff;
  text-align: center;
  padding: 30rpx;
  border-radius: 50rpx;
  font-size: 32rpx;
  font-weight: 600;
  margin-top: 40rpx;
  box-shadow: 0 8rpx 30rpx rgba(107, 159, 255, 0.3);
}

.save-btn:active {
  transform: scale(0.98);
}

/* 账号管理 */
.account-section {
  margin-top: 60rpx;
  padding: 30rpx;
  background: #fff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.section-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
  display: block;
  margin-bottom: 24rpx;
}

.delete-account-btn {
  width: 100%;
  height: 88rpx;
  background: #fff;
  border: 2rpx solid #FF4D4F;
  border-radius: 44rpx;
  color: #FF4D4F;
  font-size: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.delete-hint {
  font-size: 22rpx;
  color: #ccc;
  display: block;
  text-align: center;
  margin-top: 16rpx;
}

/* 注销弹窗 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.delete-modal {
  width: 560rpx;
  background: #fff;
  border-radius: 24rpx;
  padding: 40rpx;
}

.modal-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #FF4D4F;
  display: block;
  text-align: center;
  margin-bottom: 24rpx;
}

.modal-desc {
  font-size: 26rpx;
  color: #666;
  display: block;
  margin-bottom: 8rpx;
}

.confirm-text {
  margin-top: 24rpx;
  color: #333;
  font-weight: 500;
}

.confirm-input {
  width: 100%;
  height: 80rpx;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding: 0 20rpx;
  font-size: 28rpx;
  margin-top: 16rpx;
  box-sizing: border-box;
}

.delete-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 30rpx;
}

.delete-cancel, .delete-confirm {
  flex: 1;
  height: 80rpx;
  border-radius: 40rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
}

.delete-cancel {
  background: #f5f7fa;
  color: #666;
}

.delete-confirm {
  background: #FF4D4F;
  color: #fff;
}

.delete-confirm.disabled {
  background: #ccc;
}
</style>
