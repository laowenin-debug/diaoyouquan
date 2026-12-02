-- 钓友圈 v2.3：新建 venue_applications 表（新钓场申请）。
-- 线上是 MySQL；本地 SQLite 种子库 create_all 建表时已含这张表，无需执行。
-- 本文件只建新表、不改已有表、不动老数据；幂等（IF NOT EXISTS），可重复执行。
-- 注意：venue_applications.user_id / reviewed_by 引用 users.id；
-- 执行前 users 表须已存在（线上已有）。

CREATE TABLE IF NOT EXISTS venue_applications (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  name VARCHAR(64) NOT NULL,
  type VARCHAR(16) NOT NULL,
  city VARCHAR(32) NOT NULL,
  address VARCHAR(128) NOT NULL,
  applicant VARCHAR(64) NULL,
  phone VARCHAR(32) NOT NULL,
  price FLOAT NULL,
  intro TEXT NULL,
  date VARCHAR(16) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT '待审核',
  user_id VARCHAR(36) NULL,
  reviewed_at DATETIME NULL,
  reviewed_by VARCHAR(36) NULL,
  CONSTRAINT fk_venue_applications_user
    FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_venue_applications_reviewer
    FOREIGN KEY (reviewed_by) REFERENCES users (id)
);
