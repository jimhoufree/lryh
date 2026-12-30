// Supabase Edge Function: delete-account
// 部署命令: supabase functions deploy delete-account
// 依赖环境变量（Supabase Dashboard → Settings → Edge Functions，与 wechat-auth 共用）:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
//
// 职责：验证调用者身份后，删除其 auth.users 本体；
//      user_ring_data / user_goals / user_openid 通过外键 ON DELETE CASCADE 自动级联清空。
//      （删除 auth.users 必须用 service_role，前端无法自行完成。）

import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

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

  if (req.method !== "POST") {
    return json({ error: "仅支持 POST" }, 405)
  }

  try {
    // 1. 验证调用者身份（从 Authorization 头解析用户，而非请求体，
    //    防止任何人传别人 user_id 删别人的号）
    const authHeader = req.headers.get("Authorization") || ""
    const token = authHeader.replace("Bearer ", "").trim()
    if (!token) {
      return json({ error: "缺少 Authorization" }, 401)
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!

    const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

    const { data: { user }, error: userErr } = await adminClient.auth.getUser(token)
    if (userErr || !user) {
      return json({ error: "登录已过期，请重新登录后再注销" }, 401)
    }

    const userId = user.id
    console.log("注销账号:", userId)

    // 2. 业务数据已由外键 ON DELETE CASCADE 级联删除，
    //    但为兼容线上历史建表可能没配 CASCADE 的情况，显式清理一遍（幂等）：
    await adminClient.from("user_ring_data").delete().eq("user_id", userId)
    await adminClient.from("user_goals").delete().eq("user_id", userId)
    await adminClient.from("user_openid").delete().eq("user_id", userId)

    // 3. 删除 auth.users 本体（这会再次触发 CASCADE，重复删除是安全的空操作）
    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(userId)
    if (deleteErr) {
      console.error("删除 auth.users 失败:", deleteErr)
      return json({ error: "删除用户失败" }, 500)
    }

    return json({ ok: true, deleted: userId })
  } catch (err) {
    console.error("Edge Function 异常:", err)
    return json({ error: "服务器内部错误" }, 500)
  }
})
