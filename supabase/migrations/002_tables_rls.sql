-- 002_tables_rls.sql
-- 懒人圆环：业务建表 + 唯一约束 + RLS 行级安全
-- 执行方式：Supabase Dashboard → SQL Editor 粘贴运行（可重复执行，幂等）
-- 前置：如线上已手工建过 user_ring_data / user_goals，本脚本会自动去重后
--       为其补齐唯一约束与 RLS 策略，不会破坏已有数据。

-- ══════════════════════════════════════════════════
-- 一、业务表
-- ══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS user_ring_data (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  lying_minutes INT NOT NULL DEFAULT 0,
  sitting_minutes INT NOT NULL DEFAULT 0,
  standing_minutes INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_goals (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  lying_goal INT NOT NULL DEFAULT 480,
  sitting_goal INT NOT NULL DEFAULT 480,
  standing_goal INT NOT NULL DEFAULT 120,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ══════════════════════════════════════════════════
-- 二、历史数据去重（仅针对已存在的表；新表为空跳过）
--    同一 (user_id, date) 保留 updated_at 最新一条
-- ══════════════════════════════════════════════════

DELETE FROM user_ring_data a
USING user_ring_data b
WHERE a.user_id = b.user_id
  AND a.date = b.date
  AND a.updated_at < b.updated_at;

-- ══════════════════════════════════════════════════
-- 三、唯一约束（upsert 的 on_conflict 依赖）
-- ══════════════════════════════════════════════════

CREATE UNIQUE INDEX IF NOT EXISTS uq_ring_user_date
  ON user_ring_data(user_id, date);

-- ══════════════════════════════════════════════════
-- 四、RLS 行级安全
--    原则：anon/authenticated 只能读写自己的行；
--    user_openid 保持「启用 RLS + 零策略」＝前端默认全拒绝，
--    仅 Edge Function（service_role）可访问。
-- ══════════════════════════════════════════════════

ALTER TABLE user_ring_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_goals ENABLE ROW LEVEL SECURITY;

-- user_ring_data：增删改查四条，全部限定本人
DROP POLICY IF EXISTS "ring_own_select" ON user_ring_data;
CREATE POLICY "ring_own_select" ON user_ring_data
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "ring_own_insert" ON user_ring_data;
CREATE POLICY "ring_own_insert" ON user_ring_data
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "ring_own_update" ON user_ring_data;
CREATE POLICY "ring_own_update" ON user_ring_data
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "ring_own_delete" ON user_ring_data;
CREATE POLICY "ring_own_delete" ON user_ring_data
  FOR DELETE USING (auth.uid() = user_id);

-- user_goals：同上四条
DROP POLICY IF EXISTS "goals_own_select" ON user_goals;
CREATE POLICY "goals_own_select" ON user_goals
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "goals_own_insert" ON user_goals;
CREATE POLICY "goals_own_insert" ON user_goals
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "goals_own_update" ON user_goals;
CREATE POLICY "goals_own_update" ON user_goals
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "goals_own_delete" ON user_goals;
CREATE POLICY "goals_own_delete" ON user_goals
  FOR DELETE USING (auth.uid() = user_id);

-- 确认 user_openid 仍为默认拒绝（不创建任何策略）
-- 参考：wechat_setup.sql 已 ENABLE RLS 且无 policy，
-- anon/authenticated 全部拒绝，service_role 不受限（设计如此）。

-- ══════════════════════════════════════════════════
-- 五、回填（可选）：把本地已同步过的假邮箱用户归档提示
--    微信渠道用户 email 形如 {openid}@wechat.lazy-rings.local
-- ══════════════════════════════════════════════════
-- 无需操作，仅作说明。

-- 完成。
