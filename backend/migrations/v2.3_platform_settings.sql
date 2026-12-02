-- 钓友圈 v2.3：平台设置键值表（存 app_name 小程序内标题，默认“钓友圈”）。
-- 只建新表，无 ALTER，老数据不受影响。
-- 本地 SQLite 靠 create_all 建表，无需执行；线上 MySQL 须在发布含 v2.3 后端的新版本之前执行本文件。
-- 改名不需要重新发布小程序：前端启动时读 GET /api/v1/platform/settings 即生效。

CREATE TABLE IF NOT EXISTS platform_settings (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  `key` VARCHAR(64) NOT NULL UNIQUE,
  value TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
