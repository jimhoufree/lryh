// Supabase 配置 - 使用 uni.request 实现，无需 npm 依赖
const SUPABASE_URL = 'https://cnzgwsczkzjtdmzcyegp.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNuemd3c2N6a3pqdGRtemN5ZWdwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA5NTg5OTksImV4cCI6MjA4NjUzNDk5OX0.dudrxWUV7CxqaN04KavljttcbOe-W8onq_T6cgBHuVY'

import { clearUserCaches } from '@/utils/helpers.js'

// 存储当前会话
let currentSession = null
let currentUser = null

// 通用请求方法
// extraHeaders: 附加请求头（如 upsert 的 Prefer）
// isRetry: 标记当前请求是否为 401 刷新后的重放（防止无限循环）
const request = (method, path, data = null, useAuth = false, extraHeaders = {}, isRetry = false) => {
  return new Promise((resolve, reject) => {
    const headers = {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON_KEY,
      ...extraHeaders
    }

    if (useAuth && currentSession?.access_token) {
      headers['Authorization'] = `Bearer ${currentSession.access_token}`
    }

    uni.request({
      url: `${SUPABASE_URL}${path}`,
      method,
      data,
      header: headers,
      success: async (res) => {
        // 登录 / 刷新 token 的响应里带有 access_token、refresh_token，不能打印到控制台
        const loggedBody = path.startsWith('/auth/v1/') ? '[登录凭证已隐藏]' : res.data
        console.log(`[Supabase] ${method} ${path}`, res.statusCode, loggedBody)
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }

        // 携带鉴权且收到 401 → 尝试刷新 token 后重放一次（仅重放一次）
        if (res.statusCode === 401 && useAuth && !isRetry) {
          try {
            await refreshSession()
            request(method, path, data, useAuth, extraHeaders, true).then(resolve, reject)
          } catch (refreshErr) {
            forceLogout()
            reject({
              message: '登录已过期，请重新登录',
              code: 401,
              ...refreshErr
            })
          }
          return
        }

        // 格式化错误信息
        // 非对象响应（如网关返回的纯文本）按空对象处理，避免展开成无意义的字段
        const error = res.data && typeof res.data === 'object' ? res.data : {}
        reject({
          ...error,
          // Edge Function 用 error 字段返回错误文字，Supabase 接口用 msg / message / error_description
          message: error.msg || error.message || error.error || error.error_description ||
            `请求失败（HTTP ${res.statusCode}）`,
          status: res.statusCode
        })
      },
      fail: (err) => {
        console.error(`[Supabase] ${method} ${path} 失败:`, JSON.stringify(err))
        // 把微信 SDK 的真实错误透传出去，方便定位
        const wechatErrMsg = err.errMsg || err.message || ''
        reject({
          message: '网络请求失败: ' + wechatErrMsg,
          code: err.errno || err.errCode || 0,
          ...err
        })
      }
    })
  })
}

// ─── token 自动刷新（被动式：401 时触发）───
let refreshingPromise = null

const refreshSession = () => {
  // 并发锁：多个请求同时 401 时，共享同一次刷新，
  // 避免 Supabase refresh token 轮换（rotation）导致并发刷新互相失效
  if (refreshingPromise) return refreshingPromise

  const session = uni.getStorageSync('session')
  if (!session?.refresh_token) {
    return Promise.reject(new Error('本地无 refresh_token，无法刷新'))
  }

  refreshingPromise = request('POST', '/auth/v1/token?grant_type=refresh_token', {
    refresh_token: session.refresh_token
  }).then(data => {
    if (!data.access_token) {
      throw new Error('刷新响应中缺少 access_token')
    }
    currentSession = data
    currentUser = data.user
    uni.setStorageSync('session', data)
    uni.setStorageSync('userInfo', data.user)
    uni.setStorageSync('isLoggedIn', true)
    return data
  }).finally(() => {
    refreshingPromise = null
  })

  return refreshingPromise
}

// 刷新失败（refresh token 也失效）→ 清理本地登录态，引导重新登录
const forceLogout = () => {
  clearLocalSession()
}

// 模块初始化：恢复本地 session，冷启动后首个请求即可携带鉴权
const restoreSession = () => {
  const session = uni.getStorageSync('session')
  if (session?.access_token) {
    currentSession = session
  }
  const user = uni.getStorageSync('userInfo')
  if (user) {
    currentUser = user
  }
}
restoreSession()

// 注册
const signUp = async (email, password) => {
  try {
    const data = await request('POST', '/auth/v1/signup', {
      email,
      password
    })

    if (data.session) {
      currentSession = data.session
      currentUser = data.user
      uni.setStorageSync('session', data.session)
      uni.setStorageSync('userInfo', data.user)
    }

    return { data, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

// 登录（邮箱密码）
const signInWithPassword = async (email, password) => {
  try {
    const data = await request('POST', '/auth/v1/token?grant_type=password', {
      email,
      password
    })

    if (data.access_token) {
      currentSession = data
      currentUser = data.user
      uni.setStorageSync('session', data)
      uni.setStorageSync('userInfo', data.user)
      uni.setStorageSync('isLoggedIn', true)
    }

    return { data, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

// 登录（手机验证码）
const signInWithOtp = async (phone) => {
  try {
    const data = await request('POST', '/auth/v1/otp', {
      phone,
      create_user: true
    })

    return { data, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

// 验证 OTP
const verifyOtp = async (phone, token) => {
  try {
    const data = await request('POST', '/auth/v1/verify', {
      phone,
      token,
      type: 'sms'
    })

    if (data.access_token) {
      currentSession = data
      currentUser = data.user
      uni.setStorageSync('session', data)
      uni.setStorageSync('userInfo', data.user)
      uni.setStorageSync('isLoggedIn', true)
    }

    return { data, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

// 导出 verifyOtp 供直接调用
export const verifyOtpExport = verifyOtp

// 微信小程序登录 — 调用 Supabase Edge Function
const signInWithWechat = async (code) => {
  try {
    const data = await request('POST', '/functions/v1/wechat-auth', { code })

    // 没有带回登录凭证就不算登录成功，否则会出现“提示登录成功、实际未登录”
    if (!data || !data.access_token) {
      return {
        data: null,
        error: { message: (data && data.error) || '登录服务未返回登录凭证，请重试', code: 500 }
      }
    }

    currentSession = data
    currentUser = data.user
    uni.setStorageSync('session', data)
    uni.setStorageSync('userInfo', data.user)
    uni.setStorageSync('isLoggedIn', true)

    return { data, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

// 登出
// 无论服务端登出是否成功（断网、token 过期等），本地登录态都必须清掉，
// 否则用户点了“退出”却仍处于登录状态
const signOut = async () => {
  try {
    await request('POST', '/auth/v1/logout', null, true)
    return { error: null }
  } catch (error) {
    return { error }
  } finally {
    clearLocalSession()
  }
}

// 清理本地登录态 + 与账号绑定的本地缓存（目标、连续天数、未结束的计时）
const clearLocalSession = () => {
  currentSession = null
  currentUser = null
  uni.removeStorageSync('session')
  uni.removeStorageSync('userInfo')
  uni.setStorageSync('isLoggedIn', false)
  // 与账号绑定的本地缓存（与 helpers.js 的 clearUserCaches 保持一致）
  uni.removeStorageSync('goals')
  uni.removeStorageSync('streak')
  uni.removeStorageSync('last_record_date')
  uni.removeStorageSync('running_timer')
}

// 注销账号 — 调用 Edge Function（service_role 删除 auth.users 本体及级联数据）
const deleteAccount = async () => {
  return request('POST', '/functions/v1/delete-account', null, true)
}

// 找回密码 — 发送重置密码邮件（Supabase 会统一返回成功，不暴露邮箱是否已注册）
const resetPasswordForEmail = async (email) => {
  try {
    await request('POST', '/auth/v1/recover', { email })
    return { data: null, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

// 获取当前用户
const getCurrentUser = async () => {
  if (currentUser) return currentUser

  const session = uni.getStorageSync('session')
  if (session?.access_token) {
    currentSession = session
    try {
      const user = await request('GET', '/auth/v1/user', null, true)
      currentUser = user
      return user
    } catch (e) {
      return null
    }
  }

  return uni.getStorageSync('userInfo')
}

// 检查是否登录
const isLoggedIn = () => {
  return !!uni.getStorageSync('isLoggedIn')
}

// 查询构建器 — 支持链式调用，兼容 PostgREST 语法
const from = (table) => {
  // 内部状态：逐步累积查询参数
  const state = {
    columns: '*',
    filters: [],    // [{op, column, value}]
    orders: [],     // [{column, ascending}]
    method: 'GET',
    body: null,
    limitCount: null,
    isSingle: false
  }

  const builder = {
    // ─── select ───
    select: (columns = '*') => {
      state.columns = columns
      return builder
    },

    // ─── 过滤器 ───
    eq: (column, value) => {
      state.filters.push({ op: 'eq', column, value })
      return builder
    },
    gte: (column, value) => {
      state.filters.push({ op: 'gte', column, value })
      return builder
    },
    lte: (column, value) => {
      state.filters.push({ op: 'lte', column, value })
      return builder
    },
    gt: (column, value) => {
      state.filters.push({ op: 'gt', column, value })
      return builder
    },
    lt: (column, value) => {
      state.filters.push({ op: 'lt', column, value })
      return builder
    },
    neq: (column, value) => {
      state.filters.push({ op: 'neq', column, value })
      return builder
    },
    like: (column, value) => {
      state.filters.push({ op: 'like', column, value })
      return builder
    },

    // ─── 排序 ───
    order: (column, options = {}) => {
      state.orders.push({ column, ascending: options.ascending !== false })
      return builder
    },

    // ─── 限制数量 ───
    limit: (count) => {
      state.limitCount = count
      return builder
    },

    // ─── 只取一条 ───
    single: () => {
      state.isSingle = true
      state.limitCount = 1
      return builder
    },

    // ─── 写入操作 ───
    insert: (data) => {
      state.method = 'POST'
      state.body = data
      return builder
    },
    update: (data) => {
      state.method = 'PATCH'
      state.body = data
      return builder
    },
    upsert: (data, options = {}) => {
      state.method = 'POST'
      state.body = data
      state._onConflict = options.onConflict
      return builder
    },
    delete: () => {
      state.method = 'DELETE'
      return builder
    },

    // ─── 执行 ───
    execute: () => {
      return buildAndRequest(table, state)
    }
  }

  return builder
}

// 根据累积状态构造 URL 并发请求
const buildAndRequest = (table, state) => {
  let path = `/rest/v1/${table}`

  // select 列
  if (state.columns && state.method === 'GET') {
    path += `?select=${state.columns}`
  }

  // on_conflict (upsert)
  if (state._onConflict) {
    path += (path.includes('?') ? '&' : '?') + `on_conflict=${state._onConflict}`
  }

  // 过滤条件
  state.filters.forEach(f => {
    path += (path.includes('?') ? '&' : '?') + `${f.column}=${f.op}.${encodeURIComponent(f.value)}`
  })

  // 排序
  state.orders.forEach(o => {
    path += (path.includes('?') ? '&' : '?') + `order=${o.column}.${o.ascending ? 'asc' : 'desc'}`
  })

  // limit
  if (state.limitCount) {
    path += (path.includes('?') ? '&' : '?') + `limit=${state.limitCount}`
  }

  // upsert 必须带 Prefer 头，否则命中唯一约束时 PostgREST 返回 409
  // （URL 传参无效，必须是 HTTP header）
  const extraHeaders = state._onConflict
    ? { 'Prefer': 'resolution=merge-duplicates' }
    : undefined

  // single 模式：返回单条或 null，而非数组
  const req = request(state.method, path, state.body, true, extraHeaders)
  if (state.isSingle) {
    return req.then(data => {
      if (Array.isArray(data)) {
        return data.length > 0 ? data[0] : null
      }
      return data
    }).catch(err => {
      // PostgREST 对 single 查询找不到记录时返回 406，改为返回 null
      throw err
    })
  }

  return req
}

export const supabase = {
  auth: {
    signUp,
    signInWithPassword,
    signInWithOtp,
    signInWithWechat,
    verifyOtp,
    signOut,
    deleteAccount,
    resetPasswordForEmail,
    getUser: getCurrentUser
  },
  from
}

export { getCurrentUser, isLoggedIn, signOut as logout }
