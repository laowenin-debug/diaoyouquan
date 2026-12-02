-- 钓友圈 v2.2：回填线上已有钓场 / 野钓点的经纬度（gcj02）。
-- 背景：v2.2_add_coordinates.sql 只加列不填值；线上行是 2026-12-01 的老种子，
-- 建表时还没有经纬度，所以跑完迁移后 latitude/longitude 仍是 NULL。
-- 在 DMS 的 diaoyouquan 库 SQL 窗口执行本文件；执行后刷新 /api/v1/venues/
-- 应看到各行的 latitude/longitude 有值，地图用真数据而非本地 mock 坐标兜底。

UPDATE venues SET latitude=24.582, longitude=118.082 WHERE id='v1'; -- 青龙湖钓场
UPDATE venues SET latitude=24.732, longitude=118.148 WHERE id='v2'; -- 云水间垂钓园
UPDATE venues SET latitude=22.572, longitude=113.885 WHERE id='v3'; -- 金鳞湖生态钓场
UPDATE venues SET latitude=22.598, longitude=114.478 WHERE id='v4'; -- 碧波湾海钓基地
UPDATE venues SET latitude=36.312, longitude=120.388 WHERE id='v5'; -- 望江楼休闲钓场
UPDATE venues SET latitude=30.318, longitude=120.122 WHERE id='v6'; -- 白鹭洲竞技钓场
UPDATE venues SET latitude=24.658, longitude=118.262 WHERE id='v7'; -- 星河湾夜钓场
UPDATE venues SET latitude=30.882, longitude=114.348 WHERE id='v8'; -- 望月湖垂钓基地

UPDATE wild_spots SET latitude=24.618, longitude=117.752 WHERE id='w1'; -- 九龙江畔老钓位
UPDATE wild_spots SET latitude=24.603, longitude=118.098 WHERE id='w2'; -- 集美水库北岸
UPDATE wild_spots SET latitude=24.482, longitude=118.092 WHERE id='w3'; -- 筼筜湖东岸晨钓点
UPDATE wild_spots SET latitude=24.738, longitude=118.132 WHERE id='w4'; -- 同安野塘
UPDATE wild_spots SET latitude=24.788, longitude=118.182 WHERE id='w5'; -- 汀溪水库大坝
UPDATE wild_spots SET latitude=24.682, longitude=118.298 WHERE id='w6'; -- 大帽山溪流保护区段（禁钓）
UPDATE wild_spots SET latitude=24.528, longitude=118.018 WHERE id='w7'; -- 马銮湾野塘（私人）
UPDATE wild_spots SET latitude=22.782, longitude=113.948 WHERE id='w8'; -- 光明水库西岸

-- 验：SELECT id, name, latitude, longitude FROM venues; 应 8 行都有值。
--     SELECT id, name, latitude, longitude FROM wild_spots; 应 8 行都有值。
