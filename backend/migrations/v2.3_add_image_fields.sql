-- 钓友圈 v2.3：给 venues / wild_spots / posts 加图片 URL 列表列（JSON，可空）。
-- 线上表已存在，SQLAlchemy create_all 不会改已有表的列，必须手工执行本 SQL
-- （MySQL 5.7 支持 JSON 类型；本地 SQLite 种子库 create_all 建表时已含这三列，无需执行）。
-- 幂等说明：MySQL 无 IF NOT EXISTS 形式的 ADD COLUMN，本文件只执行一次；
-- 重复执行会报 Duplicate column name，可忽略或先查 information_schema 确认。
-- 部署顺序：先执行本 SQL，再发布含 v2.3 后端的新版本（否则新版本一启动就
--   会因 images 列不存在而 500）；回填不需要，老数据 images 为 NULL，前端按空列表处理。

ALTER TABLE venues
  ADD COLUMN images JSON NULL;

ALTER TABLE wild_spots
  ADD COLUMN images JSON NULL;

ALTER TABLE posts
  ADD COLUMN images JSON NULL;
