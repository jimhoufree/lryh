<template>
  <view class="container">
    <view class="header">
      <text class="title">数据统计</text>
      <text class="subtitle">{{ currentMonth }}</text>
    </view>

    <!-- 周统计 -->
    <view class="stats-card">
      <view class="card-title">本周数据</view>
      <view class="week-summary">
        <view class="summary-item lying">
          <text class="summary-icon">🛏️</text>
          <text class="summary-label">躺平</text>
          <text class="summary-value">{{ formatMinutes(weeklyStats.lying) }}</text>
        </view>
        <view class="summary-item sitting">
          <text class="summary-icon">🪑</text>
          <text class="summary-label">坐下</text>
          <text class="summary-value">{{ formatMinutes(weeklyStats.sitting) }}</text>
        </view>
        <view class="summary-item standing">
          <text class="summary-icon">🧍</text>
          <text class="summary-label">站立</text>
          <text class="summary-value">{{ formatMinutes(weeklyStats.standing) }}</text>
        </view>
      </view>
      
      <view class="week-chart">
        <view class="chart-row">
          <view 
            v-for="(item, index) in weekData" 
            :key="index"
            class="chart-bar-group"
          >
            <view class="bar-container">
              <view 
                class="bar lying-bar" 
                :style="{ height: (item.lying / weekMax * 240) + 'rpx' }"
              ></view>
              <view 
                class="bar sitting-bar" 
                :style="{ height: (item.sitting / weekMax * 240) + 'rpx' }"
              ></view>
              <view 
                class="bar standing-bar" 
                :style="{ height: (item.standing / weekMax * 240) + 'rpx' }"
              ></view>
            </view>
            <text class="bar-label">{{ item.date }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 月统计 -->
    <view class="stats-card">
      <view class="card-title">本月数据</view>
      <view class="month-summary">
        <view class="summary-item lying">
          <text class="summary-icon">🛏️</text>
          <text class="summary-label">躺平</text>
          <text class="summary-value">{{ formatMinutes(monthlyStats.lying) }}</text>
        </view>
        <view class="summary-item sitting">
          <text class="summary-icon">🪑</text>
          <text class="summary-label">坐下</text>
          <text class="summary-value">{{ formatMinutes(monthlyStats.sitting) }}</text>
        </view>
        <view class="summary-item standing">
          <text class="summary-icon">🧍</text>
          <text class="summary-label">站立</text>
          <text class="summary-value">{{ formatMinutes(monthlyStats.standing) }}</text>
        </view>
      </view>

      <view class="month-grid">
        <view 
          v-for="(item, index) in monthData" 
          :key="index"
          class="month-day"
          :class="{ active: item.lying + item.sitting + item.standing > 0 }"
        >
          <text class="day-num">{{ item.day }}</text>
        </view>
      </view>
    </view>

    <!-- 说明 -->
    <view class="legend">
      <view class="legend-item">
        <view class="legend-dot lying"></view>
        <text>躺平</text>
      </view>
      <view class="legend-item">
        <view class="legend-dot sitting"></view>
        <text>坐下</text>
      </view>
      <view class="legend-item">
        <view class="legend-dot standing"></view>
        <text>站立</text>
      </view>
    </view>
  </view>
</template>

<script>
import { supabase, getCurrentUser } from '@/utils/supabase.js'
import { formatMinutes, formatDate, dayDataKey, dirtyKey } from '@/utils/helpers.js'

export default {
  data() {
    return {
      currentMonth: '',
      userInfo: null,
      weekData: [],
      weekMax: 1,
      monthData: [],
      weeklyStats: {
        lying: 0,
        sitting: 0,
        standing: 0
      },
      monthlyStats: {
        lying: 0,
        sitting: 0,
        standing: 0
      }
    }
  },
  async onLoad() {
    this.userInfo = await getCurrentUser() || uni.getStorageSync('userInfo')
    this.setCurrentMonth()
    this.loaded = true
    this.loadAll()
  },
  onShow() {
    // 首次显示时 onLoad 已经在加载，不必重复请求；之后每次切回本页再刷新
    if (!this.loaded) return
    this.loadAll()
  },
  methods: {
    formatMinutes,
    formatDate,

    setCurrentMonth() {
      const now = new Date()
      const year = now.getFullYear()
      const month = String(now.getMonth() + 1).padStart(2, '0')
      this.currentMonth = `${year}年${month}月`
    },

    formatDisplayDate(date) {
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${month}/${day}`
    },

    // 周数据和月数据合并成一次云端请求：取两者中更早的起始日，到今天为止
    async loadAll() {
      const today = new Date()
      const monthStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
      const first = new Date(today)
      first.setDate(today.getDate() - 6)
      const weekStart = this.formatDate(first)
      const startDate = weekStart < monthStart ? weekStart : monthStart

      let cloudData = {}
      if (this.userInfo?.id) {
        try {
          const data = await supabase
            .from('user_ring_data')
            .select('*')
            .eq('user_id', this.userInfo.id)
            .gte('date', startDate)
            .lte('date', this.formatDate(today))
            .execute()

          if (data && Array.isArray(data)) {
            data.forEach(row => {
              cloudData[row.date] = {
                lying: row.lying_minutes,
                sitting: row.sitting_minutes,
                standing: row.standing_minutes
              }
            })
          }
        } catch (e) {
          console.log('云端加载统计失败，使用本地数据')
        }
      }

      this.loadWeekData(cloudData)
      this.loadMonthData(cloudData)
    },

    // 某天的数据：上次同步失败、还留在本地的记录优先，其次云端，再次本地缓存
    daySource(cloudData, dateStr) {
      const local = uni.getStorageSync(dayDataKey(this.userInfo, dateStr))
      if (local && uni.getStorageSync(dirtyKey(this.userInfo, dateStr))) return local
      return cloudData[dateStr] || local || { lying: 0, sitting: 0, standing: 0 }
    },

    loadWeekData(cloudData) {
      const weekDays = []
      const today = new Date()
      for (let i = 6; i >= 0; i--) {
        const date = new Date(today)
        date.setDate(today.getDate() - i)
        weekDays.push({ date, dateStr: this.formatDate(date) })
      }

      const weekData = []
      const weeklyStats = { lying: 0, sitting: 0, standing: 0 }
      let weekMax = 1  // 避免除零

      weekDays.forEach(({ date, dateStr }, i) => {
        const data = this.daySource(cloudData, dateStr)
        weekData.push({
          date: this.formatDisplayDate(date),
          dayName: i === weekDays.length - 1 ? '今天' : ['日', '一', '二', '三', '四', '五', '六'][date.getDay()],
          ...data
        })
        weeklyStats.lying += data.lying
        weeklyStats.sitting += data.sitting
        weeklyStats.standing += data.standing
        weekMax = Math.max(weekMax, data.lying, data.sitting, data.standing)
      })

      this.weekData = weekData
      this.weeklyStats = weeklyStats
      this.weekMax = weekMax
    },

    loadMonthData(cloudData) {
      const today = new Date()
      const year = today.getFullYear()
      const month = today.getMonth()
      const daysInMonth = new Date(year, month + 1, 0).getDate()

      const monthData = []
      const monthlyStats = { lying: 0, sitting: 0, standing: 0 }

      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day)
        const dateStr = this.formatDate(date)
        const data = this.daySource(cloudData, dateStr)

        monthData.push({ day, ...data })
        monthlyStats.lying += data.lying
        monthlyStats.sitting += data.sitting
        monthlyStats.standing += data.standing
      }

      this.monthData = monthData
      this.monthlyStats = monthlyStats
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
  padding-bottom: 120rpx;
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

.stats-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 30rpx;
  margin-bottom: 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.card-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 24rpx;
}

.week-summary,
.month-summary {
  display: flex;
  justify-content: space-around;
  margin-bottom: 30rpx;
}

.summary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.summary-icon {
  font-size: 40rpx;
  margin-bottom: 8rpx;
}

.summary-label {
  font-size: 24rpx;
  color: #999;
}

.summary-value {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  margin-top: 8rpx;
}

.summary-item.lying .summary-value {
  color: #6B9FFF;
}

.summary-item.sitting .summary-value {
  color: #FF8C42;
}

.summary-item.standing .summary-value {
  color: #5BC046;
}

.week-chart {
  padding: 20rpx 0;
}

/* 柱子最高 240rpx + 间距 10rpx + 日期文字，行高需容纳整组，否则最高的一组会溢出卡片 */
.chart-row {
  display: flex;
  justify-content: space-around;
  align-items: flex-end;
  height: 290rpx;
}

.chart-bar-group {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.bar-container {
  display: flex;
  align-items: flex-end;
  gap: 4rpx;
  height: 240rpx;
}

.bar {
  width: 16rpx;
  border-radius: 8rpx;
  min-height: 4rpx;
}

.lying-bar {
  background: #6B9FFF;
}

.sitting-bar {
  background: #FF8C42;
}

.standing-bar {
  background: #5BC046;
}

.bar-label {
  font-size: 20rpx;
  color: #999;
  margin-top: 10rpx;
}

.month-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.month-day {
  width: calc(14.28% - 10rpx);
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f7fa;
  border-radius: 10rpx;
}

.month-day.active {
  background: linear-gradient(135deg, #a8c5ff 0%, #6b9fff 100%);
}

.month-day.active .day-num {
  color: #fff;
}

.day-num {
  font-size: 24rpx;
  color: #666;
}

.legend {
  display: flex;
  justify-content: center;
  gap: 40rpx;
  padding: 30rpx;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.legend-dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
}

.legend-dot.lying {
  background: #6B9FFF;
}

.legend-dot.sitting {
  background: #FF8C42;
}

.legend-dot.standing {
  background: #5BC046;
}

.legend-item text {
  font-size: 24rpx;
  color: #666;
}
</style>
