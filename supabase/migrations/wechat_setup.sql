-- 微信登录映射表
-- 在 Supabase SQL Editor 中执行此脚本

CREATE TABLE IF NOT EXISTS user_openid (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  openid     TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_user_openid_openid ON user_openid(openid);
CREATE INDEX IF NOT EXISTS idx_user_openid_user_id ON user_openid(user_id);

-- 关闭该表的 RLS（Edge Function 用 service_role 访问，不需要 RLS）
ALTER TABLE user_openid ENABLE ROW LEVEL SECURITY;