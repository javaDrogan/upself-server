package com.upself.core.controller;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

record GenerationInput(String moduleName, String language, String source, int days) {}

@Service
class CourseGenerator {
    private final String endpoint;
    private final String apiKey;

    CourseGenerator(@Value("${COURSE_AI_URL:}") String endpoint, @Value("${COURSE_AI_KEY:}") String apiKey) {
        this.endpoint = endpoint;
        this.apiKey = apiKey;
    }

    Outline generate(Module module, String lang, String source) {
        // 1. 有配置时将课程资料交给私有建课服务，校验返回结构。
        if (!endpoint.isBlank()) {
            var request = RestClient.create().post().uri(endpoint);
            if (!apiKey.isBlank()) request.headers(headers -> headers.setBearerAuth(apiKey));
            Outline outline = request.body(new GenerationInput(module.name(), lang, source, 30)).retrieve().body(Outline.class);
            if (outline == null || outline.courseTitle() == null || outline.courseTitle().length() > 255 ||
                    outline.stages() == null || outline.stages().isEmpty() || outline.microLesson() == null ||
                    outline.microLesson().keyPoints() == null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            return outline;
        }
        // 2. 离线部署使用可复现的分阶段课程模板。
        String material = source == null || source.isBlank() ? module.name() : source.substring(0, Math.min(60, source.length()));
        String exercise = switch (module.key()) {
            case "lang" -> "跟读一段对话并录音对比";
            case "cognition" -> "为核心观点找一个反例";
            case "sidehustle" -> "访谈一位目标客户并记录需求";
            case "workskill" -> "将一个常用流程整理成操作清单";
            case "hobby" -> "模仿一个作品并尝试一种变化";
            case "emotion" -> "复盘一次亲友对话并练习表达感受";
            default -> "完成一次" + module.name() + "专项练习";
        };
        return new Outline(module.name() + " · " + material + " 30 天练习", List.of("1–10 阅读：" + material,
                "11–20 实践：" + exercise, "21–30 复盘并总结"), new Lesson(lang + " · " + exercise, List.of("阅读：" + material, exercise, "写一句反馈")));
    }
}
