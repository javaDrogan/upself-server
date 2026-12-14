CREATE TABLE IF NOT EXISTS body_profiles (
 user_id VARCHAR(64) PRIMARY KEY, gender VARCHAR(8), age INT, height INT, weight NUMERIC(5,1),
 chest INT, waist INT, hip INT, theme VARCHAR(16), wallpaper_json TEXT, updated_at TIMESTAMP
);
CREATE TABLE IF NOT EXISTS wardrobe_items (
 id VARCHAR(64) PRIMARY KEY, user_id VARCHAR(64), name VARCHAR(128), category VARCHAR(32),
 brand VARCHAR(64), fabric VARCHAR(64), style VARCHAR(64), seasons VARCHAR(128), color VARCHAR(32), created_at TIMESTAMP
);
CREATE TABLE IF NOT EXISTS learning_courses (
 module_key VARCHAR(64) PRIMARY KEY, module_name VARCHAR(128), need_monthly_media BOOLEAN, lang VARCHAR(128),
 course_title VARCHAR(255), stages_json TEXT, micro_lesson_json TEXT, updated_at TIMESTAMP
);
CREATE TABLE IF NOT EXISTS checkin_notes (
 id BIGSERIAL PRIMARY KEY, user_id VARCHAR(64), module_key VARCHAR(64), day_num INT CHECK(day_num BETWEEN 1 AND 30),
 note TEXT, created_at TIMESTAMP
);
CREATE INDEX IF NOT EXISTS checkin_lookup ON checkin_notes(user_id,module_key,day_num);
CREATE TABLE IF NOT EXISTS monthly_media_records (
 module_key VARCHAR(64) PRIMARY KEY, published_url VARCHAR(512), draft_format VARCHAR(32), updated_at TIMESTAMP
);
CREATE TABLE IF NOT EXISTS subscription_tokens (
 code VARCHAR(64) PRIMARY KEY, kind VARCHAR(32), duration_label VARCHAR(64), duration_days INT, tier VARCHAR(16),
 price NUMERIC(10,2), status VARCHAR(16), note VARCHAR(255), redeemed_by VARCHAR(64), expires_at TIMESTAMP, created_at TIMESTAMP
);
CREATE TABLE IF NOT EXISTS pro_custom_menus (
 id VARCHAR(64) PRIMARY KEY, user_id VARCHAR(64), group_key VARCHAR(16), icon VARCHAR(16), label VARCHAR(128),
 source_label VARCHAR(255), description TEXT, need_monthly_media BOOLEAN, payload_json TEXT, created_at TIMESTAMP
);
