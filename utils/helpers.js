// 公共工具函数 — 供所有页面引用

/**
 * 格式化分钟为可读文字
 * @param {number} minutes
 * @param {boolean} compact - true: "8时30分", false: "8小时30分钟"
 * @returns {string}
 */
export function formatMinutes(minutes, compact = true) {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (compact) {
    if (hours > 0) return `${hours}时${mins}分`
    return `${mins}分`
  }
  if (hours > 0 && mins > 0) return `${hours}小时${mins}分钟`
  if (hours > 0) return `${hours}小时`
  return `${mins}分钟`
}

/**
 * 格式化日期为 YYYY-MM-DD
 * @param {Date} date
 * @returns {string}
 */
export function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 加载用户目标（优先云端，本地兜底）
 * @param {object} supabase - supabase 实例
 * @param {object} userInfo - 用户信息（需含 id）
 * @returns {Promise<{lying: number, sitting: number, standing: number}>}
 */
export async function loadUserGoals(supabase, userInfo) {
  const defaults = { lying: 480, sitting: 480, standing: 120 }

  if (userInfo?.id) {
    try {
      const data = await supabase
        .from('user_goals')
        .select('*')
        .eq('user_id', userInfo.id)
        .single()
        .execute()

      if (data) {
        const goals = {
          lying: data.lying_goal,
          sitting: data.sitting_goal,
          standing: data.standing_goal
        }
        uni.setStorageSync('goals', goals)
        return goals
      }
    } catch (e) {
      console.log('从云端加载目标失败，使用本地数据')
    }
  }

  return uni.getStorageSync('goals') || defaults
}

/**
 * 从云端行数据计算连续记录天数（跨设备）
 * 规则：从今天（无记录则从昨天）往回数连续有记录的天数；
 *       一天三环总和为 0 视为「无记录」。
 * @param {Array<{date: string, lying_minutes: number, sitting_minutes: number, standing_minutes: number}>} rows
 * @returns {number}
 */
export function computeStreak(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return 0

  const recorded = new Set()
  rows.forEach(r => {
    const total = (r.lying_minutes || 0) + (r.sitting_minutes || 0) + (r.standing_minutes || 0)
    if (total > 0) recorded.add(r.date)
  })
  if (recorded.size === 0) return 0

  const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

  let cursor = new Date()
  if (!recorded.has(fmt(cursor))) {
    cursor = new Date(Date.now() - 86400000)  // 今天还没记录 → 从昨天起数
    if (!recorded.has(fmt(cursor))) return 0  // 昨天也没有 → 断签
  }

  let streak = 0
  while (recorded.has(fmt(cursor))) {
    streak++
    cursor = new Date(cursor.getTime() - 86400000)
  }
  return streak
}

/**
 * 某天三环数据的本地缓存 key（按账号隔离，避免同一设备切换账号时串数据）
 */
export function dayDataKey(userInfo, dateStr) {
  return `data_${userInfo?.id || 'anon'}_${dateStr}`
}

/**
 * “本地比云端新”标记的 key：云同步失败时写入，下次加载以本地为准并回传
 */
export function dirtyKey(userInfo, dateStr) {
  return `dirty_${userInfo?.id || 'anon'}_${dateStr}`
}

/**
 * 列出某账号所有“待同步”（上次云同步失败）的日期，供启动时逐条补传
 * @returns {string[]} 日期数组，YYYY-MM-DD
 */
export function pendingDirtyDates(userInfo) {
  const prefix = `dirty_${userInfo?.id || 'anon'}_`
  let keys = []
  try {
    keys = uni.getStorageInfoSync().keys || []
  } catch (e) {
    return []
  }
  return keys.filter(k => k.indexOf(prefix) === 0).map(k => k.slice(prefix.length))
}

/**
 * 退出登录时清理与账号相关的本地缓存（三环数据本身已按账号隔离，无需清理）
 */
export function clearUserCaches() {
  uni.removeStorageSync('goals')
  uni.removeStorageSync('streak')
  uni.removeStorageSync('last_record_date')
  uni.removeStorageSync('running_timer')
}

/**
 * 加载某天的三环数据（云端优先，本地兜底，最终兜底全 0）
 * 若上次云同步失败（存在待同步标记），则本地数据更新，以本地为准。
 * @param {string} dateStr - YYYY-MM-DD
 * @returns {Promise<{lying: number, sitting: number, standing: number, fromCloud: boolean, localAhead: boolean}>}
 *   localAhead=true 表示本地比云端新，调用方应触发一次回传
 */
export async function loadDayData(supabase, userInfo, dateStr) {
  const zero = { lying: 0, sitting: 0, standing: 0 }
  const key = dayDataKey(userInfo, dateStr)
  const local = uni.getStorageSync(key) || zero
  const hasData = d => (d.lying || 0) + (d.sitting || 0) + (d.standing || 0) > 0

  let cloud = null
  let cloudFailed = false

  if (userInfo?.id) {
    try {
      // 兼容单条对象 / 数组两种返回
      const raw = await supabase
        .from('user_ring_data')
        .select('*')
        .eq('user_id', userInfo.id)
        .eq('date', dateStr)
        .single()
        .execute()
      const row = Array.isArray(raw) ? raw[0] : raw

      if (row) {
        cloud = {
          lying: row.lying_minutes || 0,
          sitting: row.sitting_minutes || 0,
          standing: row.standing_minutes || 0
        }
      }
    } catch (e) {
      cloudFailed = true
      console.log(`loadDayData(${dateStr}) 云端加载失败，回落本地`)
    }
  }

  // 上次同步失败的本地新数据优先，不能被云端旧值覆盖
  if (uni.getStorageSync(dirtyKey(userInfo, dateStr)) && hasData(local)) {
    return { ...local, fromCloud: false, localAhead: true }
  }

  if (cloud) {
    uni.setStorageSync(key, cloud)
    return { ...cloud, fromCloud: true, localAhead: false }
  }

  // 云端请求失败：沿用本地。请求成功但云端没有这一行且本地有数据：需要回传
  const localAhead = !cloudFailed && !!userInfo?.id && hasData(local)
  return { ...local, fromCloud: false, localAhead }
}
