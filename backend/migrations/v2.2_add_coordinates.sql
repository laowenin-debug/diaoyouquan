-- 钓友圈 v2.2：给 venues / wild_spots 加经纬度列（gcj02，可空）。
-- 线上表已存在，SQLAlchemy create_all 不会改已有表的列，必须手工执行本 SQL
-- （MySQL；本地 SQLite 种子库 create_all 建表时已含这两列，无需执行）。
-- 幂等说明：MySQL 无 IF NOT EXISTS 形式的 ADD COLUMN，本文件只执行一次；
-- 重复执行会报 Duplicate column name，可忽略或先查 information_schema 确认。

ALTER TABLE venues
  ADD COLUMN latitude FLOAT NULL,
  ADD COLUMN longitude FLOAT NULL;

ALTER TABLE wild_spots
  ADD COLUMN latitude FLOAT NULL,
  ADD COLUMN longitude FLOAT NULL;
