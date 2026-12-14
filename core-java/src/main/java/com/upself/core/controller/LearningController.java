package com.upself.core.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

record MenuRequest(@Pattern(regexp="pro_[a-zA-Z0-9_-]{1,60}") String id,
                   @NotBlank @Pattern(regexp="short|long|asset") String groupKey, @Size(max=16) String icon,
                   @NotBlank @Size(max=128) String label, @Size(max=255) String sourceLabel,
                   @Size(max=4000) String description, boolean needMonthlyMedia, @Size(max=200000) String payloadJson) {}
record MenuView(String id, String groupKey, String icon, String label, String sourceLabel, String description,
                boolean needMonthlyMedia, String payloadJson) {}
record CourseRequest(@NotBlank String moduleKey, @Size(max=128) String lang, @Size(max=4000) String source) {}
record CheckinRequest(@Min(1) @Max(30) int dayNum, @Size(max=8000) String note) {}
record DraftRequest(@NotBlank String moduleKey, @NotBlank @Pattern(regexp="xhs|douyin|mp") String draftFormat) {}
record PublishRequest(@NotBlank String moduleKey, @NotBlank @Pattern(regexp="xhs|douyin|mp") String draftFormat,
                      @NotBlank @Size(max=512) @Pattern(regexp="https?://[^\\s<>\"']+") String publishedUrl) {}
record Module(String key, String name, boolean monthly) {}
record Note(int dayNum, String note) {}
record Lesson(String title, List<String> keyPoints) {}
record Outline(String courseTitle, List<String> stages, Lesson microLesson) {}
record Course(String moduleKey, String moduleName, boolean needMonthlyMedia, String lang, String courseTitle,
              List<String> stages, Lesson microLesson, List<Integer> checkInDays, List<Note> notes, String publishedUrl) {}
record Draft(String moduleKey, String draftFormat, String draft) {}

@RestController
@RequestMapping("/api/v1/core")
public class LearningController {
    private static final List<Module> BUILT_INS = List.of(new Module("lang", "学外语", false),
            new Module("cognition", "提高认知", true), new Module("sidehustle", "副业实战", true),
            new Module("workskill", "工作技能", true), new Module("hobby", "兴趣审美", true), new Module("emotion", "情感学习", false));
    private final SubscriptionService subscriptions;
    private final JdbcTemplate database;
    private final ObjectMapper json;
    private final CourseGenerator generator;

    LearningController(SubscriptionService subscriptions, JdbcTemplate database, ObjectMapper json, CourseGenerator generator) {
        this.subscriptions = subscriptions;
        this.database = database;
        this.json = json;
        this.generator = generator;
    }

    @GetMapping("/custom-menus")
    public List<MenuView> menus(@RequestHeader(value="X-Upself-Token", defaultValue="") String code) {
        subscriptions.requirePro(code);
        return database.query("SELECT * FROM pro_custom_menus WHERE user_id='default' ORDER BY created_at",
                (row, index) -> new MenuView(row.getString("id"), row.getString("group_key"), row.getString("icon"),
                        row.getString("label"), row.getString("source_label"), row.getString("description"),
                        row.getBoolean("need_monthly_media"), row.getString("payload_json")));
    }

    @PostMapping("/custom-menus")
    public MenuView saveMenu(@RequestHeader(value="X-Upself-Token", defaultValue="") String code,
                             @Valid @RequestBody MenuRequest menu) {
        // 1. 校验会员并限制月更开关仅用于长期课程。
        subscriptions.requirePro(code);
        String id = menu.id() == null ? "pro_" + UUID.randomUUID() : menu.id();
        boolean monthly = "long".equals(menu.groupKey()) && menu.needMonthlyMedia();
        // 2. 同一个频道再次保存时更新内容，保留创建顺序。
        database.update("""
                INSERT INTO pro_custom_menus(id,user_id,group_key,icon,label,source_label,description,need_monthly_media,payload_json,created_at)
                VALUES(?,'default',?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET
                group_key=EXCLUDED.group_key,icon=EXCLUDED.icon,label=EXCLUDED.label,source_label=EXCLUDED.source_label,
                description=EXCLUDED.description,need_monthly_media=EXCLUDED.need_monthly_media,payload_json=EXCLUDED.payload_json
                """, id, menu.groupKey(), menu.icon(), menu.label(), menu.sourceLabel(), menu.description(), monthly, menu.payloadJson());
        return new MenuView(id,menu.groupKey(),menu.icon(),menu.label(),menu.sourceLabel(),menu.description(),monthly,menu.payloadJson());
    }

    @DeleteMapping("/custom-menus/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteMenu(@RequestHeader(value="X-Upself-Token", defaultValue="") String code, @PathVariable String id) {
        // 1. 只允许清理当前账户实际拥有的自定义模块。
        subscriptions.requirePro(code);
        if (database.update("DELETE FROM pro_custom_menus WHERE id=? AND user_id='default'", id) == 0) return;
        // 2. 同一事务删除关联打卡、课程和发布记录。
        database.update("DELETE FROM checkin_notes WHERE module_key=? AND user_id='default'", id);
        database.update("DELETE FROM learning_courses WHERE module_key=?", id);
        database.update("DELETE FROM monthly_media_records WHERE module_key=?", id);
    }

    private List<Module> modules(String code) {
        List<Module> modules = new ArrayList<>(BUILT_INS);
        if ("PRO".equals(subscriptions.current(code).tier())) {
            menus(code).stream().filter(menu -> "long".equals(menu.groupKey()))
                    .map(menu -> new Module(menu.id(), menu.label(), menu.needMonthlyMedia())).forEach(modules::add);
        }
        return modules;
    }

    private Module resolve(String code, String key) {
        return modules(code).stream().filter(module -> module.key().equals(key)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @GetMapping("/courses")
    public List<Course> courses(@RequestHeader(value="X-Upself-Token", defaultValue="") String code) {
        return modules(code).stream().map(this::course).toList();
    }

    private Course course(Module module) {
        // 1. 汇总笔记，热力图按照天数去重，保留同日追加的笔记。
        List<Note> notes = database.query("SELECT day_num,note FROM checkin_notes WHERE user_id='default' AND module_key=? ORDER BY day_num,id",
                (row,index) -> new Note(row.getInt(1), row.getString(2)), module.key());
        List<Integer> days = notes.stream().map(Note::dayNum).distinct().toList();
        String link = database.query("SELECT published_url FROM monthly_media_records WHERE module_key=?",
                (row,index) -> row.getString(1), module.key()).stream().findFirst().orElse(null);
        // 2. 恢复定制课程，尚未建课时保留默认学习路径。
        return database.query("SELECT * FROM learning_courses WHERE module_key=?", (row,index) -> {
            try {
                return new Course(module.key(), module.name(), module.monthly(), row.getString("lang"), row.getString("course_title"),
                        List.of(json.readValue(row.getString("stages_json"), String[].class)),
                        json.readValue(row.getString("micro_lesson_json"), Lesson.class), days, notes, link);
            } catch (JsonProcessingException exception) {
                throw new IllegalStateException(exception);
            }
        }, module.key()).stream().findFirst().orElseGet(() -> new Course(module.key(), module.name(), module.monthly(),
                "中文", module.name() + " · 30 天", List.of("1–10 入门", "11–20 实践", "21–30 复盘"),
                new Lesson(module.name(), List.of("提炼一个要点", "完成一次练习")), days, notes, link));
    }

    @PostMapping("/courses/generate")
    public Course generate(@RequestHeader(value="X-Upself-Token", defaultValue="") String code,
                           @Valid @RequestBody CourseRequest request) throws JsonProcessingException {
        // 1. 验证课程可见性，再使用指定语言与资料生成大纲。
        Module module = resolve(code, request.moduleKey());
        String lang = request.lang() == null ? "中文" : request.lang();
        Outline outline = generator.generate(module, lang, request.source());
        // 2. 更新教学内容，保留已有打卡和发布链接。
        database.update("""
                INSERT INTO learning_courses(module_key,module_name,need_monthly_media,lang,course_title,stages_json,micro_lesson_json,updated_at)
                VALUES(?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(module_key) DO UPDATE SET
                module_name=EXCLUDED.module_name,need_monthly_media=EXCLUDED.need_monthly_media,lang=EXCLUDED.lang,
                course_title=EXCLUDED.course_title,stages_json=EXCLUDED.stages_json,micro_lesson_json=EXCLUDED.micro_lesson_json,updated_at=CURRENT_TIMESTAMP
                """, module.key(), module.name(), module.monthly(), lang, outline.courseTitle(),
                json.writeValueAsString(outline.stages()), json.writeValueAsString(outline.microLesson()));
        return course(module);
    }

    @PostMapping("/courses/{moduleKey}/checkin")
    public Course checkin(@RequestHeader(value="X-Upself-Token", defaultValue="") String code,
                          @PathVariable String moduleKey, @Valid @RequestBody CheckinRequest request) {
        Module module = resolve(code, moduleKey);
        database.update("INSERT INTO checkin_notes(user_id,module_key,day_num,note,created_at) VALUES('default',?,?,?,CURRENT_TIMESTAMP)",
                module.key(), request.dayNum(), request.note() == null ? "" : request.note());
        return course(module);
    }

    private Module monthly(String code, String key) {
        Module module = resolve(code, key);
        if (!module.monthly()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "该模块不支持月更");
        return module;
    }

    @PostMapping("/media/generate-draft")
    public Draft draft(@RequestHeader(value="X-Upself-Token", defaultValue="") String code, @Valid @RequestBody DraftRequest request) {
        // 1. 仅提取支持月更的课程近 30 天非空练习记录。
        Module module = monthly(code, request.moduleKey());
        List<String> entries = database.query("""
                SELECT day_num,note FROM checkin_notes WHERE module_key=? AND user_id='default'
                AND created_at>=? AND TRIM(note)<>'' ORDER BY day_num,id
                """, (row,index) -> "Day " + row.getInt(1) + " · " + row.getString(2), module.key(),
                java.sql.Timestamp.from(java.time.Instant.now().minus(java.time.Duration.ofDays(30))));
        // 2. 根据发布平台组织开头、笔记正文与结尾。
        String body = String.join("\n", entries);
        String text = switch (request.draftFormat()) {
            case "xhs" -> "✨ 我的" + module.name() + "月度清单\n\n" + body + "\n\n#个人成长 #" + module.name();
            case "douyin" -> "[开场] 这个月我如何练习" + module.name() + "？\n[口播] " + body.replace("\n", "\n[切镜] ") + "\n[结尾] 你会先试哪一步？";
            default -> "# " + module.name() + "月度复盘\n\n## 本月实践\n\n" + body + "\n\n## 下月计划\n选一项最有效的实践继续跟踪。";
        };
        return new Draft(module.key(), request.draftFormat(), text);
    }

    @PostMapping("/media/publish-link")
    public PublishRequest publish(@RequestHeader(value="X-Upself-Token", defaultValue="") String code,
                                  @Valid @RequestBody PublishRequest request) {
        monthly(code, request.moduleKey());
        database.update("""
                INSERT INTO monthly_media_records(module_key,published_url,draft_format,updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP)
                ON CONFLICT(module_key) DO UPDATE SET published_url=EXCLUDED.published_url,draft_format=EXCLUDED.draft_format,updated_at=CURRENT_TIMESTAMP
                """, request.moduleKey(), request.publishedUrl(), request.draftFormat());
        return request;
    }
}
