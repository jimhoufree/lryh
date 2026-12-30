<template>
  <view class="container">
    <!-- 用户信息 -->
    <view class="user-header" v-if="userInfo">
      <view class="user-info">
        <text class="user-name">{{ displayName }}</text>
        <text class="user-label">今日懒人数据</text>
      </view>
      <view class="header-actions">
        <view class="share-entry" @click="goShare">
          <text>📤 分享</text>
        </view>
        <view class="logout-btn" @click="handleLogout">
          <text>退出</text>
        </view>
      </view>
    </view>

    <!-- 日期显示 -->
    <view class="date-display">
      <text class="date-text">{{ currentDate }}</text>
    </view>

    <!-- 连续打卡 -->
    <view class="streak-display" v-if="streak > 0">
      <text class="streak-text">🔥 已连续记录 {{ streak }} 天</text>
    </view>

    <!-- 三个圆环 -->
    <view class="rings-container">
      <!-- 躺平圆环 -->
      <view class="ring-item" @click="selectStatus('lying')">
        <view class="ring-wrapper">
          <view class="ring-circle lying" :class="{ active: activeStatus === 'lying' }">
            <view class="ring-progress" :style="{ '--progress': getProgress('lying') }"></view>
            <view class="ring-content">
              <text class="ring-icon">🛏️</text>
              <text class="ring-value">{{ formatMinutes(today.lying) }}</text>
              <text class="ring-goal">/ {{ formatMinutes(goals.lying) }}</text>
            </view>
          </view>
        </view>
        <text class="ring-label">躺平</text>
        <text class="ring-status" :class="{ running: activeStatus === 'lying' }">
          {{ activeStatus === 'lying' ? '计时中...' : '点击开始' }}
        </text>
      </view>

      <!-- 坐下圆环 -->
      <view class="ring-item" @click="selectStatus('sitting')">
        <view class="ring-wrapper">
          <view class="ring-circle sitting" :class="{ active: activeStatus === 'sitting' }">
            <view class="ring-progress" :style="{ '--progress': getProgress('sitting') }"></view>
            <view class="ring-content">
              <text class="ring-icon">🪑</text>
              <text class="ring-value">{{ formatMinutes(today.sitting) }}</text>
              <text class="ring-goal">/ {{ formatMinutes(goals.sitting) }}</text>
            </view>
          </view>
        </view>
        <text class="ring-label">坐下</text>
        <text class="ring-status" :class="{ running: activeStatus === 'sitting' }">
          {{ activeStatus === 'sitting' ? '计时中...' : '点击开始' }}
        </text>
      </view>

      <!-- 站立圆环 -->
      <view class="ring-item" @click="selectStatus('standing')">
        <view class="ring-wrapper">
          <view class="ring-circle standing" :class="{ active: activeStatus === 'standing' }">
            <view class="ring-progress" :style="{ '--progress': getProgress('standing') }"></view>
            <view class="ring-content">
              <text class="ring-icon">🧍</text>
              <text class="ring-value">{{ formatMinutes(today.standing) }}</text>
              <text class="ring-goal">/ {{ formatMinutes(goals.standing) }}</text>
            </view>
          </view>
        </view>
        <text class="ring-label">站立</text>
        <text class="ring-status" :class="{ running: activeStatus === 'standing' }">
          {{ activeStatus === 'standing' ? '计时中...' : '点击开始' }}
        </text>
      </view>
    </view>

    <!-- 提示文字 -->
    <view class="tip-box">
      <text class="tip-text">{{ activeStatus !== 'none' ? '再次点击停止计时' : '点击圆环开始计时' }}</text>
      <text class="edit-link" @click="showEditModal">✏️ 手动编辑</text>
    </view>

    <!-- 编辑弹窗 -->
    <view class="modal-overlay" v-if="editModalVisible" @click="hideEditModal">
      <view class="edit-modal" @click.stop>
        <text class="modal-title">编辑今日时长</text>
        <view class="edit-item">
          <text class="edit-label">🛏️ 躺平</text>
          <view class="edit-input-wrap">
            <input class="edit-input" type="number" v-model.number="editForm.lying" />
            <text class="edit-unit">分钟</text>
          </view>
        </view>
        <view class="edit-item">
          <text class="edit-label">🪑 坐下</text>
          <view class="edit-input-wrap">
            <input class="edit-input" type="number" v-model.number="editForm.sitting" />
            <text class="edit-unit">分钟</text>
          </view>
        </view>
        <view class="edit-item">
          <text class="edit-label">🧍 站立</text>
          <view class="edit-input-wrap">
            <input class="edit-input" type="number" v-model.number="editForm.standing" />
            <text class="edit-unit">分钟</text>
          </view>
        </view>
        <view class="edit-actions">
          <view class="edit-cancel" @click="hideEditModal">取消</view>
          <view class="edit-save" @click="saveManualData">保存</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { supabase, getCurrentUser, logout, isLoggedIn } from '@/utils/supabase.js'
import {
  formatMinutes,
  formatDate,
  loadUserGoals,
  loadDayData,
  computeStreak,
  dayDataKey,
  dirtyKey,
  pendingDirtyDates,
  clearUserCaches
} from '@/utils/helpers.js'

export default {
  data() {
    return {
      userInfo: null,
      goals: {
        lying: 480,
        sitting: 480,
        standing: 120
      },
      today: {
        lying: 0,
        sitting: 0,
        standing: 0
      },
      activeStatus: 'none',
      isTimerRunning: false,
      timer: null,
      startTime: null,
      currentDate: '',
      streak: 0,
      // 连续天数来源：'cloud' 以云端为准，'local' 沿用本地
      streakSource: 'local',
      // 当前 streak 数值是否已经把“今天”算进去
      streakIncludesToday: false,
      // 今天已提示过“达成目标”的状态
      achieved: {},
      // 云端已有记录的日期（全为 0 且云端无记录时不写空行）
      cloudRowDates: {},
      // 跨天结算进行中（避免 onShow 重入）
      settling: false,
      // 保存队列：上一次完成后再发下一次
      saveQueue: null,
      prevData: {
        lying: 0,
        sitting: 0,
        standing: 0
      },
      editModalVisible: false,
      editForm: {
        lying: 0,
        sitting: 0,
        standing: 0
      }
    }
  },
  computed: {
    // 微信登录的用户带的是内部占位邮箱，不能展示给用户
    displayName() {
      const email = this.userInfo && this.userInfo.email
      return email && !/@wechat\.lazy-rings\.local$/.test(email) ? email : '用户'
    }
  },
  async onLoad() {
    this.currentDate = this.formatDate(new Date())

    // 引导页判断：首次启动显示引导
    const guided = uni.getStorageSync('onboarding_done')
    if (!guided) {
      uni.redirectTo({ url: '/pages/guide/guide' })
      return
    }

    // 连续打卡天数：先读本地作兜底（云端不可用时沿用），稍后云端结果会覆盖
    this.streak = uni.getStorageSync('streak') || 0
    const lastDate = uni.getStorageSync('last_record_date')
    const yesterday = this.formatDate(new Date(Date.now() - 86400000))
    // 如果上次记录不是昨天也不是今天，本地 streak 已断签
    if (lastDate && lastDate !== yesterday && lastDate !== this.currentDate) {
      this.streak = 0
    }

    await this.checkLogin()
    await this.loadGoals()
    await this.loadTodayData()
    await this.loadStreakFromCloud()
    // 以往同步失败、还留在本地的记录：逐条补传
    this.syncDirtyDays()
    // 小程序被回收后重新打开：恢复未结束的计时
    this.restoreRunningTimer()
  },
  async onShow() {
    // 跨天结算进行中不重复进入
    if (this.settling) return

    // 页面实例可能跨一次“退出 → 重新登录”存活：切回时确认当前账号
    await this.refreshAccount()

    // 主页是 tabBar 页会长期存活：跨天后要把未结束的计时按零点拆开，再切到新的一天
    const today = this.formatDate(new Date())
    if (today !== this.currentDate) {
      this.settling = true
      try {
        let carry = null
        if (this.isTimerRunning) {
          const status = this.activeStatus
          const parts = this.splitElapsed(this.startTime, this.currentDate)
          if (this.timer) {
            clearInterval(this.timer)
            this.timer = null
          }
          // 零点前的时长记到前一天
          const oldData = { ...this.today }
          oldData[status] = Math.min(1440, this.prevData[status] + parts.beforeMidnight)
          this.isTimerRunning = false
          this.clearRunningTimer()
          await this.saveDayData(this.currentDate, oldData)
          carry = { status, ...parts }
        }

        this.currentDate = today
        this.achieved = {}
        await this.loadTodayData()
        // 零点后的时长接着记到当天，计时继续
        if (carry) this.resumeCarry(carry)
        await this.loadStreakFromCloud()
      } finally {
        this.settling = false
      }
      return
    }

    // 计时进行中不重载今日数据：防止云端返回的旧快照与本地累计值叠加
    if (this.isTimerRunning) return
    await this.loadGoals()
    await this.loadTodayData()
    await this.loadStreakFromCloud()
    this.syncDirtyDays()
  },
  onHide() {
    // 切后台/锁屏时立即存档：微信会在数秒后挂起脚本，之后的定时存档不会再执行
    if (this.isTimerRunning) {
      this.saveTodayData()
    }
  },
  onUnload() {
    if (this.timer) {
      clearInterval(this.timer)
    }
    this.saveTodayData()
  },
  methods: {
    formatMinutes,
    formatDate,

    async checkLogin() {
      // 冷启动时静默微信登录是异步的：先等它结束再判断，避免已登录用户被误跳到登录页
      if (!isLoggedIn()) {
        const app = getApp({ allowDefault: true })
        const pending = app && app.globalData && app.globalData.silentLoginPromise
        if (pending) {
          try {
            // 最多等 5 秒：微信登录接口迟迟不回调时按未登录处理，避免首页一直空白
            await Promise.race([
              pending,
              new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000))
            ])
          } catch (e) {
            // 静默登录失败或超时，按未登录处理
          }
        }
      }

      if (!isLoggedIn()) {
        uni.redirectTo({
          url: '/pages/login/login'
        })
        return
      }
      this.userInfo = await getCurrentUser()
      if (!this.userInfo) {
        // 尝试从本地存储获取
        this.userInfo = uni.getStorageSync('userInfo')
      }
    },

    async handleLogout() {
      uni.showModal({
        title: '提示',
        content: '确定要退出登录吗？',
        success: async (res) => {
          if (res.confirm) {
            // 计时中的数据先落盘，再退出
            if (this.isTimerRunning) {
              this.stopTimer(this.activeStatus)
            }
            await logout()
            // 清掉与账号绑定的本地缓存，避免同一设备换账号后串数据
            clearUserCaches()
            uni.redirectTo({
              url: '/pages/login/login'
            })
          }
        }
      })
    },

    async loadGoals() {
      this.goals = await loadUserGoals(supabase, this.userInfo)
    },

    async loadTodayData() {
      // 云端优先、本地兜底（loadDayData 已封装）
      const data = await loadDayData(supabase, this.userInfo, this.currentDate)
      // 等待期间如果计时被恢复了（onLoad 续上了之前的计时），不能用加载结果改写
      // today / prevData，否则之后的分钟数会在已保存的值上再叠加一遍
      if (this.isTimerRunning) return
      this.today = {
        lying: data.lying,
        sitting: data.sitting,
        standing: data.standing
      }
      this.prevData = { ...this.today }
      if (data.fromCloud) {
        this.$set(this.cloudRowDates, this.currentDate, true)
      }
      // 本地有尚未同步成功的新数据：回传云端
      if (data.localAhead) {
        this.saveTodayData()
      }
    },

    // 云端连续打卡（跨设备）：以云端记录为准，本地数据不参与计算
    async loadStreakFromCloud() {
      if (!this.userInfo?.id) return
      try {
        // 多取一些天数，避免长期记录被截断（每天最多一行，数据量很小）
        const since = this.formatDate(new Date(Date.now() - 3650 * 86400000))
        const rows = await supabase
          .from('user_ring_data')
          .select('date, lying_minutes, sitting_minutes, standing_minutes')
          .eq('user_id', this.userInfo.id)
          .gte('date', since)
          .execute()

        if (Array.isArray(rows)) {
          this.streak = computeStreak(rows)
          this.streakSource = 'cloud'
          this.streakIncludesToday = this.hasRecordOn(rows, this.currentDate)
          uni.setStorageSync('streak', this.streak)
        }
      } catch (e) {
        // 云端不可用：沿用本地 streak
        this.streakSource = 'local'
        console.log('云端加载连续天数失败，沿用本地')
      }
    },

    hasRecordOn(rows, dateStr) {
      return rows.some(r => r.date === dateStr &&
        (r.lying_minutes || 0) + (r.sitting_minutes || 0) + (r.standing_minutes || 0) > 0)
    },

    saveTodayData() {
      // 排队保存：等上一次完成后再发，避免网络慢时旧请求晚到、把新数据盖掉。
      // 先做快照，因为 this.today 会被计时器不断改写
      const dateStr = this.currentDate
      const snapshot = {
        lying: this.today.lying,
        sitting: this.today.sitting,
        standing: this.today.standing
      }
      this.saveQueue = (this.saveQueue || Promise.resolve())
        .then(() => this.saveDayData(dateStr, snapshot))
        .catch(e => console.log('保存失败', e))
      return this.saveQueue
    },

    // 保存某一天的数据：先写本地，再同步云端（仅当天更新连续天数）
    async saveDayData(dateStr, data) {
      uni.setStorageSync(dayDataKey(this.userInfo, dateStr), data)

      if (dateStr === this.currentDate) {
        // 计算连续打卡天数：仅当天确有数据时才写记录日期
        const hasTodayData = (data.lying + data.sitting + data.standing) > 0
        if (hasTodayData) {
          const lastDate = uni.getStorageSync('last_record_date')
          const yesterday = this.formatDate(new Date(Date.now() - 86400000))
          if (lastDate !== dateStr) {
            if (this.streakSource === 'cloud') {
              // 云端值：未包含今天时才 +1，已包含则保持
              if (!this.streakIncludesToday) {
                this.streak += 1
              }
            } else if (lastDate === yesterday) {
              this.streak = (uni.getStorageSync('streak') || 0) + 1
            } else {
              this.streak = 1
            }
            this.streakIncludesToday = true
            uni.setStorageSync('last_record_date', dateStr)
          }
          uni.setStorageSync('streak', this.streak)
        }
      }

      // 同步到服务器
      if (!this.userInfo) return

      // 三项都是 0 且云端本来没有这一天的记录：不往云端写空行
      const total = data.lying + data.sitting + data.standing
      if (total === 0 && !this.cloudRowDates[dateStr]) return

      try {
        await this.uploadDayData(dateStr, data)
        this.$set(this.cloudRowDates, dateStr, true)
        uni.removeStorageSync(dirtyKey(this.userInfo, dateStr))
      } catch (e) {
        console.log('同步到服务器失败', e)
        // 标记“本地比云端新”：下次加载时以本地为准并回传，避免被云端旧值覆盖
        uni.setStorageSync(dirtyKey(this.userInfo, dateStr), true)
      }
    },

    // 把某一天的数据写入云端（存在则更新），失败时抛出错误
    uploadDayData(dateStr, data) {
      return supabase
        .from('user_ring_data')
        .upsert({
          user_id: this.userInfo.id,
          date: dateStr,
          lying_minutes: data.lying,
          sitting_minutes: data.sitting,
          standing_minutes: data.standing,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id,date'
        })
        .execute()
    },

    // 补传以往同步失败的日子里留在本地的记录（当天的由常规保存流程处理）
    async syncDirtyDays() {
      if (!this.userInfo?.id) return
      const dates = pendingDirtyDates(this.userInfo)
      for (const dateStr of dates) {
        if (dateStr === this.currentDate) continue
        const local = uni.getStorageSync(dayDataKey(this.userInfo, dateStr))
        if (!local) {
          uni.removeStorageSync(dirtyKey(this.userInfo, dateStr))
          continue
        }
        const data = {
          lying: local.lying || 0,
          sitting: local.sitting || 0,
          standing: local.standing || 0
        }
        try {
          await this.uploadDayData(dateStr, data)
          uni.removeStorageSync(dirtyKey(this.userInfo, dateStr))
        } catch (e) {
          // 仍失败：保留标记，下次启动再试
        }
      }
    },

    // 切回主页时确认当前账号：页面实例跨“退出 → 重新登录”存活且换了账号时，
    // 不能沿用上一个账号的数据
    async refreshAccount() {
      if (!isLoggedIn()) return
      const current = await getCurrentUser() || uni.getStorageSync('userInfo')
      if (!current || current.id === this.userInfo?.id) return

      // 上一个账号的计时不再保存
      if (this.isTimerRunning) {
        if (this.timer) {
          clearInterval(this.timer)
          this.timer = null
        }
        this.clearRunningTimer()
        this.isTimerRunning = false
        this.activeStatus = 'none'
        this.startTime = null
      }

      this.userInfo = current
      this.today = { lying: 0, sitting: 0, standing: 0 }
      this.prevData = { lying: 0, sitting: 0, standing: 0 }
      this.streak = 0
      this.streakSource = 'local'
      this.streakIncludesToday = false
      this.achieved = {}
      this.cloudRowDates = {}
    },

    selectStatus(status) {
      if (this.activeStatus === status) {
        this.stopTimer(status)
      } else {
        if (this.activeStatus !== 'none') {
          this.stopTimer(this.activeStatus)
        }
        this.startTimer(status)
      }
    },

    startTimer(status) {
      this.startTime = Date.now()
      this.prevData = { ...this.today }
      this.activeStatus = status
      this.isTimerRunning = true
      this.persistRunningTimer()
      this.runTicks(status)
    },

    // 计时状态写入本地：小程序切后台被回收后，重新打开时可以续上
    persistRunningTimer() {
      uni.setStorageSync('running_timer', {
        uid: this.userInfo?.id || '',
        status: this.activeStatus,
        startTime: this.startTime,
        prevData: { ...this.prevData },
        date: this.currentDate
      })
    },

    clearRunningTimer() {
      uni.removeStorageSync('running_timer')
    },

    // 恢复被回收前未结束的计时：按开始时间续算，中间经过的时长照常计入
    restoreRunningTimer() {
      const saved = uni.getStorageSync('running_timer')
      if (!saved || !saved.startTime || !saved.status) return

      // 只续上本人的计时
      if (saved.uid !== (this.userInfo?.id || '')) {
        this.clearRunningTimer()
        return
      }

      const status = saved.status
      const base = (saved.prevData && saved.prevData[status]) || 0
      let carry

      if (saved.date === this.currentDate) {
        carry = {
          carryMinutes: Math.max(0, Math.floor((Date.now() - saved.startTime) / 60000)),
          carryStart: saved.startTime
        }
      } else {
        // 被回收期间跨了天：零点前的部分补记到原来那天，零点后的部分记到当天
        const parts = this.splitElapsed(saved.startTime, saved.date)
        carry = parts
        if (parts.beforeMidnight > 0) {
          const oldDate = saved.date
          loadDayData(supabase, this.userInfo, oldDate).then(old => {
            const oldData = {
              lying: old.lying || 0,
              sitting: old.sitting || 0,
              standing: old.standing || 0
            }
            oldData[status] = Math.min(1440, base + parts.beforeMidnight)
            return this.saveDayData(oldDate, oldData)
          }).catch(() => {})
        }
      }

      this.clearRunningTimer()
      this.resumeCarry({ status, ...carry })
    },

    // 把一段已经过去的时长记到当天，并从起点继续计时
    resumeCarry(carry) {
      this.prevData = { ...this.today }
      this.startTime = carry.carryStart
      this.activeStatus = carry.status
      this.isTimerRunning = true
      this.today[carry.status] = this.prevData[carry.status] + carry.carryMinutes
      this.persistRunningTimer()
      this.runTicks(carry.status)
    },

    // 某一天 24:00 的时间戳
    dayEnd(dateStr) {
      const [y, m, d] = dateStr.split('-').map(Number)
      return new Date(y, m - 1, d + 1, 0, 0, 0).getTime()
    },

    // 把“从 startDate 的 startTime 开始、到现在还没结束”的计时按零点拆开：
    // beforeMidnight 记到 startDate；carryMinutes（当天零点之后的部分）记到今天。
    // 中间隔了整天的，那几天不计入。
    splitElapsed(startTime, startDate) {
      const now = Date.now()
      const startDayEnd = this.dayEnd(startDate)
      const todayStart = this.dayEnd(this.currentDate) - 86400000
      // 当天这一段从今天零点算起（原来那天的 24:00 即今天零点；隔了多天则只算今天）
      const segStart = Math.max(startDayEnd, todayStart)
      return {
        beforeMidnight: Math.max(0, Math.floor((Math.min(now, startDayEnd) - startTime) / 60000)),
        carryMinutes: Math.max(0, Math.floor((now - segStart) / 60000)),
        carryStart: segStart
      }
    },

    runTicks(status) {
      let tick = 0
      this.timer = setInterval(() => {
        tick++
        const elapsed = Math.floor((Date.now() - this.startTime) / 1000 / 60)
        this.today[status] = this.prevData[status] + elapsed
        // 每30秒自动存档，防止 App 被杀丢失数据
        if (tick % 30 === 0) {
          this.saveTodayData()
        }
      }, 1000)
    },

    stopTimer(status) {
      if (this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }

      this.clearRunningTimer()
      this.saveTodayData()

      this.activeStatus = 'none'
      this.isTimerRunning = false
      this.startTime = null

      this.checkAchievement(status)
    },

    checkAchievement(status) {
      const goal = this.goals[status]
      const actual = this.today[status]

      // 每种状态每天只提示一次，避免反复停止计时时重复弹出
      if (this.achieved[status]) return

      if (actual >= goal) {
        this.$set(this.achieved, status, true)
        uni.showModal({
          title: '🎉 达成目标！',
          content: `你今天${this.getStatusName(status)}了${actual}分钟，达标啦！`,
          showCancel: false,
          confirmText: '太棒了'
        })
      }
    },

    getStatusName(status) {
      const names = {
        lying: '躺平',
        sitting: '坐下',
        standing: '站立'
      }
      return names[status] || status
    },

    getProgress(status) {
      const goal = this.goals[status]
      const actual = this.today[status]
      return Math.min(100, Math.round((actual / goal) * 100))
    },

    // 手动编辑弹窗
    showEditModal() {
      // 如果正在计时，先停掉
      if (this.activeStatus !== 'none') {
        this.stopTimer(this.activeStatus)
      }
      this.editForm = { ...this.today }
      this.editModalVisible = true
    },

    hideEditModal() {
      this.editModalVisible = false
    },

    async saveManualData() {
      // 校验非负整数
      const keys = ['lying', 'sitting', 'standing']
      for (const k of keys) {
        const v = parseInt(this.editForm[k])
        // 上限 1440 分钟（一天的分钟数）
        if (isNaN(v) || v < 0 || v > 1440) {
          uni.showToast({ title: '请输入 0 到 1440 之间的分钟数', icon: 'none' })
          return
        }
        this.editForm[k] = v
      }

      // 三项合计不能超过一天的分钟数（先校验，再写入）
      if (this.editForm.lying + this.editForm.sitting + this.editForm.standing > 1440) {
        uni.showToast({ title: '三项合计不能超过 1440 分钟', icon: 'none' })
        return
      }
      this.today = { ...this.editForm }
      this.editModalVisible = false
      await this.saveTodayData()
      uni.showToast({ title: '已更新', icon: 'success' })
    },

    // 跳转分享页
    goShare() {
      uni.navigateTo({ url: '/pages/share/share' })
    }
  },
  onShareAppMessage() {
    return {
      title: '懒人圆环 - 记录我的悠闲生活',
      path: '/pages/index/index'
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

.user-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
  padding: 20rpx 24rpx;
  background: #fff;
  border-radius: 16rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}

.user-label {
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
}

.logout-btn {
  padding: 12rpx 24rpx;
  background: #f5f7fa;
  border-radius: 20rpx;
  font-size: 24rpx;
  color: #666;
}

.date-display {
  text-align: center;
  margin-bottom: 40rpx;
}

.date-text {
  font-size: 36rpx;
  font-weight: 600;
  color: #333;
  display: block;
}

.streak-display {
  text-align: center;
  margin-bottom: 20rpx;
}

.streak-text {
  font-size: 26rpx;
  color: #FF8C42;
  font-weight: 600;
}

.rings-container {
  display: flex;
  justify-content: space-around;
  align-items: flex-start;
  flex-wrap: wrap;
  margin-top: 20rpx;
}

.ring-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 20rpx;
}

.ring-wrapper {
  position: relative;
}

.ring-circle {
  width: 200rpx;
  height: 200rpx;
  border-radius: 50%;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  overflow: hidden;
}

.ring-circle::before {
  content: '';
  position: absolute;
  top: 10rpx;
  left: 10rpx;
  right: 10rpx;
  bottom: 10rpx;
  border-radius: 50%;
  background: #fff;
  z-index: 1;
}

.ring-circle.lying {
  background: linear-gradient(135deg, #a8c5ff 0%, #6b9fff 50%, #4a7dff 100%);
}

.ring-circle.sitting {
  background: linear-gradient(135deg, #ffc78a 0%, #ffb366 50%, #ff8c42 100%);
}

.ring-circle.standing {
  background: linear-gradient(135deg, #a8e86c 0%, #7ed957 50%, #5bc046 100%);
}

.ring-circle.active {
  transform: scale(1.08);
  box-shadow: 0 10rpx 40rpx rgba(107, 159, 255, 0.4);
}

.ring-progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: 50%;
  background: conic-gradient(
    transparent 0deg,
    rgba(255, 255, 255, 0.3) calc(var(--progress) * 3.6deg),
    transparent calc(var(--progress) * 3.6deg)
  );
  z-index: 0;
}

.ring-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.ring-icon {
  font-size: 48rpx;
  margin-bottom: 8rpx;
}

.ring-value {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
}

.ring-goal {
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
}

.ring-label {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  margin-top: 20rpx;
}

.ring-status {
  font-size: 24rpx;
  color: #bbb;
  margin-top: 10rpx;
  min-height: 32rpx;
}

.ring-status.running {
  color: #6b9fff;
  font-weight: 500;
}

.tip-box {
  position: fixed;
  bottom: 120rpx;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(255, 255, 255, 0.9);
  padding: 20rpx 40rpx;
  border-radius: 40rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.08);
}

.tip-text {
  font-size: 26rpx;
  color: #666;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}

.ring-circle.active .ring-icon {
  animation: pulse 1s infinite;
}

/* 头部操作区 */
.header-actions {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.share-entry {
  padding: 12rpx 24rpx;
  background: linear-gradient(135deg, #6B9FFF 0%, #4a7dff 100%);
  border-radius: 20rpx;
  font-size: 24rpx;
  color: #fff;
}

/* 手动编辑入口 */
.edit-link {
  font-size: 24rpx;
  color: #6B9FFF;
  margin-left: 20rpx;
}

/* 编辑弹窗 */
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

.edit-modal {
  width: 540rpx;
  background: #fff;
  border-radius: 24rpx;
  padding: 40rpx;
}

.modal-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
  display: block;
  text-align: center;
  margin-bottom: 30rpx;
}

.edit-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.edit-label {
  font-size: 28rpx;
  color: #333;
}

.edit-input-wrap {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.edit-input {
  width: 160rpx;
  height: 72rpx;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding: 0 16rpx;
  font-size: 28rpx;
  text-align: center;
  box-sizing: border-box;
}

.edit-unit {
  font-size: 26rpx;
  color: #999;
}

.edit-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 30rpx;
}

.edit-cancel, .edit-save {
  flex: 1;
  height: 80rpx;
  border-radius: 40rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
}

.edit-cancel {
  background: #f5f7fa;
  color: #666;
}

.edit-save {
  background: linear-gradient(135deg, #6B9FFF 0%, #4a7dff 100%);
  color: #fff;
}
</style>
