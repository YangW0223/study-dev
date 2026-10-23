-- 2026-10-23 本地定向补齐；源自当前 study/sql/reconciliation/target-schema.json。
-- 执行前已完整备份；仅适用于缺少下述表/字段的本地 study_system。
USE `study_system`;

CREATE TABLE `robot_chat_action` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '主键',
  `conversation_id` varchar(64) NOT NULL COMMENT '会话id，与 spring_ai_chat_memory.conversation_id 一致',
  `content_hash` varchar(32) NOT NULL COMMENT '助手正文 MD5',
  `actions_json` mediumtext NOT NULL COMMENT '可点入口 JSON 数组',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_robot_chat_action_conv_hash` (`conversation_id`,`content_hash`),
  KEY `idx_robot_chat_action_conv` (`conversation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='学习机器人对话可点入口';

CREATE TABLE `sys_notice_info` (
  `notice_id` bigint NOT NULL AUTO_INCREMENT COMMENT '通知id',
  `user_id` bigint NOT NULL COMMENT '接收用户id',
  `notice_title` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '通知标题',
  `notice_content` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '通知内容',
  `notice_type` enum('system','video') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '通知类型',
  `read_flag` enum('yes','no') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'no' COMMENT '是否已读',
  `biz_id` bigint DEFAULT NULL COMMENT '关联业务id',
  `biz_path` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '前端跳转路径',
  `push_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '推送时间(由数据库控制)',
  `read_time` datetime DEFAULT NULL COMMENT '已读时间',
  PRIMARY KEY (`notice_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统通知信息';

ALTER TABLE `video_info` ADD COLUMN `knowledge_point_id` bigint DEFAULT NULL COMMENT '知识点id';

CREATE TABLE `video_upload_chunk_info` (
  `chunk_id` bigint NOT NULL AUTO_INCREMENT COMMENT '分片id',
  `task_id` bigint NOT NULL COMMENT '上传任务id',
  `part_number` int NOT NULL COMMENT '分片序号',
  `chunk_size` bigint NOT NULL COMMENT '分片实际字节大小',
  `chunk_hash` varchar(128) NOT NULL COMMENT '分片ETag/hash',
  `chunk_status` enum('pending','uploaded','merged') NOT NULL COMMENT '分片状态',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`chunk_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='视频上传分片信息';

CREATE TABLE `video_upload_task_info` (
  `task_id` bigint NOT NULL AUTO_INCREMENT COMMENT '任务id',
  `user_id` bigint NOT NULL COMMENT '发起上传的用户id',
  `video_id` bigint DEFAULT NULL COMMENT '视频id',
  `knowledge_point_id` bigint DEFAULT NULL COMMENT '知识点id',
  `course_code` varchar(64) NOT NULL COMMENT '课程编码',
  `video_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '视频名称',
  `video_desc` varchar(512) DEFAULT NULL COMMENT '视频描述',
  `bucket_name` varchar(128) NOT NULL COMMENT '桶名称',
  `filename` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '文件名',
  `file_size` bigint NOT NULL COMMENT '文件总大小字节',
  `file_hash` varchar(64) NOT NULL COMMENT '文件指纹',
  `minio_upload_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT 'minio分片上传id',
  `part_size` int NOT NULL DEFAULT '0' COMMENT '分片字节大小',
  `part_count` int NOT NULL DEFAULT '0' COMMENT '分片总数',
  `uploaded_chunks` int NOT NULL DEFAULT '0' COMMENT '已上传分片数量',
  `task_status` enum('waiting','uploading','paused','merging','completed','canceled','failed') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '任务状态',
  `remark` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT '备注',
  `create_by` varchar(64) NOT NULL COMMENT '创建人',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_by` varchar(64) NOT NULL COMMENT '更新人',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `knowledge_point_ids` text COMMENT '完整知识点关联集合（英文逗号分隔）',
  `replacement_video_id` bigint DEFAULT NULL COMMENT '替换目标视频id（完成绑定前独立保存）',
  `exclusive_binding` tinyint(1) NOT NULL DEFAULT '1' COMMENT '是否拒绝知识点已有其他视频关联',
  PRIMARY KEY (`task_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='视频上传任务信息';
