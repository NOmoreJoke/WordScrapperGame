-- 限时挑战记录表
CREATE TABLE IF NOT EXISTS challenge_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_type VARCHAR(20) NOT NULL, -- 'time-attack' | 'endless'
  score INTEGER NOT NULL DEFAULT 0,
  words_count INTEGER NOT NULL DEFAULT 0,
  words TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_challenge_records_type_score ON challenge_records(challenge_type, score DESC);
CREATE INDEX IF NOT EXISTS idx_challenge_records_user_type ON challenge_records(user_id, challenge_type);
