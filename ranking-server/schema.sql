-- 発行だけでは書き込まない。登録を受理したときに限り、有効期限まで使用済みの券を保持する。
CREATE TABLE IF NOT EXISTS receipts (
  ticket TEXT PRIMARY KEY,
  receipt TEXT NOT NULL,
  expires INTEGER NOT NULL,
  improved INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS receipt_expiry ON receipts(expires);

-- 集計のたびに全件を走査せずに済むよう、歴代部門も登録時に更新する。
-- sort_ms は今日の100本だけ実測値を使い、他部門では常に0。
CREATE TABLE IF NOT EXISTS records (
  board TEXT NOT NULL,
  player TEXT NOT NULL,
  name TEXT NOT NULL,
  rule TEXT NOT NULL,
  score INTEGER NOT NULL,
  saved INTEGER NOT NULL,
  critical INTEGER NOT NULL,
  ms INTEGER NOT NULL,
  sort_ms INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  ticket TEXT NOT NULL,
  PRIMARY KEY(board, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS top_records ON records(board, score DESC, sort_ms, updated, player);
