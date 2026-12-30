<template>
  <view class="container">
    <view class="header">
      <text class="title">我的战绩</text>
    </view>

    <!-- 海报预览 -->
    <view class="poster-wrap">
      <canvas 
        canvas-id="posterCanvas"
        id="posterCanvas"
        class="poster-canvas"
        :style="{ width: canvasWidth + 'px', height: canvasHeight + 'px' }"
      ></canvas>
    </view>

    <!-- 操作按钮 -->
    <view class="actions">
      <button class="save-btn" @click="saveToAlbum">
        <text>保存到相册</text>
      </button>
      <button class="share-btn" open-type="share">
        <text>发送给朋友</text>
      </button>
    </view>

    <view class="tip">
      <text>长按海报也可保存或转发</text>
    </view>
  </view>
</template>

<script>
import { supabase, getCurrentUser } from '@/utils/supabase.js'
import { loadDayData, loadUserGoals } from '@/utils/helpers.js'

export default {
  data() {
    return {
      canvasWidth: 375,
      canvasHeight: 600,
      userInfo: null,
      today: { lying: 0, sitting: 0, standing: 0 },
      goals: { lying: 480, sitting: 480, standing: 120 },
      currentDate: '',
      posterPath: ''
    }
  },
  async onLoad() {
    this.currentDate = this.formatDate(new Date())
    this.userInfo = await getCurrentUser() || uni.getStorageSync('userInfo')
    await this.loadTodayData()
  },
  methods: {
    formatDate(date) {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    },

    formatHours(minutes) {
      const hours = Math.floor(minutes / 60)
      const mins = minutes % 60
      if (hours > 0) {
        return `${hours}h${mins}m`
      }
      return `${mins}m`
    },

    getProgress(status) {
      const goal = this.goals[status]
      const actual = this.today[status]
      return Math.min(1, actual / goal)
    },

    async loadTodayData() {
      // 云端优先、本地兜底：换设备分享不再是空数据
      const [data, goals] = await Promise.all([
        loadDayData(supabase, this.userInfo, this.currentDate),
        loadUserGoals(supabase, this.userInfo)
      ])
      this.today = {
        lying: data.lying,
        sitting: data.sitting,
        standing: data.standing
      }
      this.goals = goals

      // 延迟绘制，等 canvas 渲染完成
      setTimeout(() => {
        this.drawPoster()
      }, 300)
    },

    drawPoster() {
      const ctx = uni.createCanvasContext('posterCanvas')
      const W = 375
      const H = 600
      this.canvasWidth = W
      this.canvasHeight = H

      // 背景
      ctx.setFillStyle('#F8F9FC')
      ctx.fillRect(0, 0, W, H)

      // 白色内容卡片
      ctx.setFillStyle('#FFFFFF')
      ctx.setShadow(0, 4, 20, 'rgba(0,0,0,0.06)')
      this.roundRect(ctx, 16, 20, W - 32, H - 40, 16)
      ctx.fill()
      ctx.setShadow(0, 0, 0, 'transparent')

      // 标题
      ctx.setFillStyle('#333333')
      ctx.setFontSize(20)
      ctx.setTextAlign('center')
      ctx.fillText('🛏️ 懒人圆环', W / 2, 65)

      ctx.setFontSize(13)
      ctx.setFillStyle('#999999')
      ctx.fillText(`${this.currentDate} 战绩`, W / 2, 95)

      // 三个圆环（居中排列）
      const statuses = [
        { key: 'lying', label: '躺平', icon: '🛏️', color: '#6B9FFF' },
        { key: 'sitting', label: '坐下', icon: '🪑', color: '#FF8C42' },
        { key: 'standing', label: '站立', icon: '🧍', color: '#5BC046' }
      ]

      const ringR = 45
      const ringSpacing = 115
      const startX = (W - ringSpacing * 3 + 35) / 2
      const ringY = 180

      statuses.forEach((s, i) => {
        const cx = startX + ringSpacing * i + ringR
        const cy = ringY
        const progress = this.getProgress(s.key)

        // 背景圆环
        ctx.beginPath()
        ctx.arc(cx, cy, ringR, 0, 2 * Math.PI)
        ctx.setStrokeStyle('#EEEEEE')
        ctx.setLineWidth(6)
        ctx.stroke()

        // 进度弧
        if (progress > 0) {
          ctx.beginPath()
          ctx.arc(cx, cy, ringR, -0.5 * Math.PI, -0.5 * Math.PI + 2 * Math.PI * progress)
          ctx.setStrokeStyle(s.color)
          ctx.setLineWidth(6)
          ctx.setLineCap('round')
          ctx.stroke()
        }

        // 图标
        ctx.setFontSize(28)
        ctx.setTextAlign('center')
        ctx.fillText(s.icon, cx, cy + 10)

        // 标签
        ctx.setFontSize(13)
        ctx.setFillStyle('#666666')
        ctx.fillText(s.label, cx, cy + ringR + 24)

        // 数值
        ctx.setFontSize(15)
        ctx.setFillStyle('#333333')
        ctx.fillText(this.formatHours(this.today[s.key]), cx, cy + ringR + 46)

        // 达标标记
        if (progress >= 1) {
          ctx.setFontSize(12)
          ctx.setFillStyle('#5BC046')
          ctx.fillText('✓ 已达标', cx, cy + ringR + 66)
        }
      })

      // 分割线
      ctx.setStrokeStyle('#F0F0F0')
      ctx.setLineWidth(1)
      ctx.beginPath()
      ctx.moveTo(60, 320)
      ctx.lineTo(W - 60, 320)
      ctx.stroke()

      // 趣味文案
      const slogans = [
        '今天也是一个合格的懒人 😴',
        '躺平也是一种生活态度 🛌',
        '懒人有懒福 ✨',
        '明天继续加油（偷懒）💪'
      ]
      const slogan = slogans[Math.floor(Math.random() * slogans.length)]

      ctx.setFontSize(15)
      ctx.setFillStyle('#6B9FFF')
      ctx.setTextAlign('center')
      ctx.fillText(slogan, W / 2, 355)

      // 小程序码区域
      // TODO: 上线后替换为真实小程序码图片，使用 ctx.drawImage(qrCodePath, x, y, w, h)
      // 目前使用品牌 logo 作为占位
      const qrX = (W - 80) / 2
      const qrY = 390

      // 浅色背景卡片
      ctx.setFillStyle('#F0F4FF')
      this.roundRect(ctx, qrX, qrY, 80, 80, 12)
      ctx.fill()

      // 品牌 logo emoji 替代小程序码
      ctx.setFontSize(36)
      ctx.setFillStyle('#6B9FFF')
      ctx.setTextAlign('center')
      ctx.fillText('🛏️', W / 2, qrY + 50)

      // 底部引导文字
      ctx.setFontSize(12)
      ctx.setFillStyle('#6B9FFF')
      ctx.fillText('懒人圆环 · 扫码一起躺', W / 2, 488)

      ctx.draw(false, () => {
        // canvas 绘制完成后生成临时图片
        setTimeout(() => {
          uni.canvasToTempFilePath({
            canvasId: 'posterCanvas',
            destWidth: W * 2,
            destHeight: H * 2,
            success: (res) => {
              this.posterPath = res.tempFilePath
            },
            fail: (err) => {
              console.error('生成海报图片失败:', err)
            }
          }, this)
        }, 500)
      })
    },

    // 圆角矩形
    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.lineTo(x + w - r, y)
      ctx.arc(x + w - r, y + r, r, -0.5 * Math.PI, 0)
      ctx.lineTo(x + w, y + h - r)
      ctx.arc(x + w - r, y + h - r, r, 0, 0.5 * Math.PI)
      ctx.lineTo(x + r, y + h)
      ctx.arc(x + r, y + h - r, r, 0.5 * Math.PI, Math.PI)
      ctx.lineTo(x, y + r)
      ctx.arc(x + r, y + r, r, Math.PI, 1.5 * Math.PI)
      ctx.closePath()
    },

    async saveToAlbum() {
      // #ifdef MP-WEIXIN
      // 先要求用户同意隐私协议（保存到相册涉及隐私接口）
      try {
        await new Promise((resolve, reject) => {
          wx.requirePrivacyAuthorize({
            success: resolve,
            fail: reject
          })
        })
      } catch (e) {
        uni.showToast({ title: '需要同意隐私协议才能保存', icon: 'none' })
        return
      }
      // #endif

      uni.showLoading({ title: '保存中...' })
      // 按 2 倍尺寸导出，高分屏上保存的海报才不会发虚
      uni.canvasToTempFilePath({
        canvasId: 'posterCanvas',
        destWidth: this.canvasWidth * 2,
        destHeight: this.canvasHeight * 2,
        success: (res) => {
          uni.saveImageToPhotosAlbum({
            filePath: res.tempFilePath,
            success: () => {
              uni.hideLoading()
              uni.showToast({ title: '已保存到相册', icon: 'success' })
            },
            fail: (err) => {
              uni.hideLoading()
              if (String(err.errMsg || '').includes('auth deny')) {
                // 微信只询问一次相册权限，拒绝后需要引导用户去设置页手动打开
                uni.showModal({
                  title: '需要相册权限',
                  content: '保存海报需要授权访问相册，请在设置中打开「添加到相册」',
                  confirmText: '去设置',
                  success: (res) => {
                    if (res.confirm) {
                      uni.openSetting()
                    }
                  }
                })
              } else {
                uni.showToast({ title: '保存失败', icon: 'none' })
              }
            }
          })
        },
        fail: () => {
          uni.hideLoading()
          uni.showToast({ title: '生成图片失败', icon: 'none' })
        }
      }, this)
    }
  },

  onShareAppMessage() {
    return {
      title: '看看我的懒人战绩！',
      path: '/pages/index/index',
      imageUrl: this.posterPath || ''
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
  display: flex;
  flex-direction: column;
  align-items: center;
}

.header {
  text-align: center;
  margin-bottom: 30rpx;
}

.title {
  font-size: 36rpx;
  font-weight: 700;
  color: #333;
}

.poster-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 30rpx;
}

.poster-canvas {
  width: 750rpx;
  height: 1200rpx;
  background: #fff;
  border-radius: 16rpx;
  box-shadow: 0 8rpx 30rpx rgba(0, 0, 0, 0.08);
}

.actions {
  display: flex;
  gap: 30rpx;
  margin-top: 20rpx;
}

.save-btn, .share-btn {
  width: 280rpx;
  height: 88rpx;
  border-radius: 44rpx;
  font-size: 28rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
}

.save-btn {
  background: linear-gradient(135deg, #6B9FFF 0%, #4a7dff 100%);
  color: #fff;
}

.share-btn {
  background: linear-gradient(135deg, #07c160 0%, #06ad56 100%);
  color: #fff;
}

button::after {
  border: none;
}

.tip {
  margin-top: 20rpx;
  font-size: 24rpx;
  color: #bbb;
}
</style>
