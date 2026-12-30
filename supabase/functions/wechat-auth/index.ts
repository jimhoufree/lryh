// Supabase Edge Function: wechat-auth
// 部署命令: supabase functions deploy wechat-auth
// 环境变量需要在 Supabase Dashboard → Settings → Edge Functions 中配置:
//   WECHAT_APPID, WECHAT_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// json 辅助函数
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    },
  })
}

serve(async (req) => {
  // CORS 预检
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    })
  }

  try {
    const { code } = await req.json()
    if (!code) {
      return json({ error: "缺少 code 参数" }, 400)
    }

    const WECHAT_APPID  = Deno.env.get("WECHAT_APPID")!
    const WECHAT_SECRET = Deno.env.get("WECHAT_SECRET")!
    const SUPABASE_URL  = Deno.env.get("SUPABASE_URL")!
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!

    // 1. code → openid
    const wxUrl = `https://api.weixin.qq.com/sns/jscode2session?appid=${WECHAT_APPID}&secret=${WECHAT_SECRET}&js_code=${code}&grant_type=authorization_code`
    const wxRes = await fetch(wxUrl)
    const wxData = await wxRes.json()

    if (wxData.errcode) {
      console.error("微信 code2session 失败:", wxData)
      return json({ error: `微信登录失败: ${wxData.errmsg}` }, 400)
    }

    const { openid } = wxData

    // 2. admin 客户端（绕过 RLS，用于数据库操作和用户创建）
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    // 3. 查找已有用户
    const { data: existing } = await adminClient
      .from("user_openid")
      .select("user_id")
      .eq("openid", openid)
      .maybeSingle()

    let userId = existing?.user_id
    // 本次请求新建的账号 id：仅用于映射写入失败时回滚，找回的旧账号绝不能删
    let createdNewUserId: string | null = null

    // 4. 不存在 → 创建新用户（或找回历史上丢了映射的旧账号）
    if (!userId) {
      const fakeEmail = `${openid}@wechat.lazy-rings.local`
      const { data: newUser, error: createErr } = await adminClient.auth.admin.createUser({
        email: fakeEmail,
        password: crypto.randomUUID(),
        email_confirm: true,
      })

      if (!createErr && newUser?.user) {
        userId = newUser.user.id
        createdNewUserId = newUser.user.id
      } else {
        // 创建失败的常见原因：这个微信号以前建过账号，但映射没写成功（邮箱重复）。
        // 按假邮箱找回已有账号，下面再补上映射。
        const { data: linked } = await adminClient.auth.admin.generateLink({
          type: "magiclink",
          email: fakeEmail,
        })
        if (linked?.user?.id) {
          userId = linked.user.id
          console.log("找回已有的微信账号:", userId)
        } else {
          console.error("创建用户失败:", createErr)
          return json({ error: "创建用户失败" }, 500)
        }
      }

      // 记录 openid 映射
      const { error: mapErr } = await adminClient.from("user_openid").insert({
        user_id: userId,
        openid: openid,
      })

      if (mapErr) {
        // 并发首次登录可能撞上 openid 唯一约束：改用已存在的那条映射，
        // 并删掉本次多建的账号，避免同一个微信号对应两个账号、数据被拆开
        const { data: raced } = await adminClient
          .from("user_openid")
          .select("user_id")
          .eq("openid", openid)
          .maybeSingle()

        if (raced?.user_id) {
          if (createdNewUserId) await adminClient.auth.admin.deleteUser(createdNewUserId)
          userId = raced.user_id
        } else {
          console.error("写入 user_openid 失败:", mapErr)
          if (createdNewUserId) await adminClient.auth.admin.deleteUser(createdNewUserId)
          return json({ error: "创建登录映射失败" }, 500)
        }
      }
    }

    // 5. 生成 access_token
    // 用 admin 客户端签发 magiclink，获取 token_hash
    const fakeEmail = `${openid}@wechat.lazy-rings.local`
    const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
      type: "magiclink",
      email: fakeEmail,
    })

    if (linkErr) {
      console.error("generateLink 失败:", linkErr)
      return json({ error: "生成登录链接失败" }, 500)
    }

    const tokenHash = linkData.properties?.token_hash
    if (!tokenHash) {
      console.error("无法从 generateLink 获取 token_hash")
      return json({ error: "获取 token 失败" }, 500)
    }

    // 6. 用 anon 客户端调用 verifyOtp（用户级认证操作必须用 anon key）
    const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const { data: verifyData, error: verifyErr } = await anonClient.auth.verifyOtp({
      token_hash: tokenHash,
      type: "magiclink",
    })

    if (verifyErr) {
      console.error("verifyOtp 失败:", verifyErr)
      return json({ error: "创建会话失败" }, 500)
    }

    return json({
      access_token: verifyData.session?.access_token,
      refresh_token: verifyData.session?.refresh_token,
      user: { id: userId },
    })

  } catch (err) {
    console.error("Edge Function 异常:", err)
    return json({ error: "服务器内部错误" }, 500)
  }
})
