package com.upself.core.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class CoreTest {
    @Test
    void calculatesBothProfiles() {
        var male = BodyProfile.calculate(new ProfileRequest("男",26,176,72,96,82,95,"dark"), null);
        var female = BodyProfile.calculate(new ProfileRequest("女",25,165,52,86,64,90,"light"), null);
        assertEquals(1695, male.bmr());
        assertEquals(2475, male.tdee());
        assertEquals(1265, female.bmr());
        assertEquals("X型沙漏曲线身形", female.bodyShape());
    }

    @Test
    void tokenLifecycleAndCheckins() {
        var source = new DriverManagerDataSource("jdbc:h2:mem:core;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        var schema = new ResourceDatabasePopulator(new ClassPathResource("schema.sql"));
        schema.execute(source);
        schema.execute(source);
        var database = new JdbcTemplate(source);
        var mapper = new ObjectMapper();
        var service = new SubscriptionService(database, null, mapper, false);
        var issued = service.issue(new IssueRequest("TMP", "PRO", "7天", 7, BigDecimal.TEN, "测试"));
        assertEquals("unused", issued.status());
        assertEquals("FREE", service.current(issued.code()).tier());
        assertTrue(service.redeem(issued.code()).expiresAt().isAfter(Instant.now()));
        assertThrows(ResponseStatusException.class, () -> service.redeem(issued.code()));
        assertEquals(1, service.summary().activeCount());
        service.revoke(issued.code());
        assertEquals("FREE", service.current(issued.code()).tier());
        assertThrows(ResponseStatusException.class, () -> service.redeem(issued.code()));
        var learning = new LearningController(service, database, mapper, new CourseGenerator("", ""));
        assertEquals(6, learning.courses("").size());
        learning.checkin("", "cognition", new CheckinRequest(1, "第一条笔记"));
        var updated = learning.checkin("", "cognition", new CheckinRequest(1, "追加笔记"));
        assertEquals(1, updated.checkInDays().size());
        assertEquals(2, updated.notes().size());
        assertTrue(learning.draft("", new DraftRequest("cognition", "mp")).draft().contains("追加笔记"));
        assertThrows(ResponseStatusException.class, () -> learning.draft("", new DraftRequest("emotion", "mp")));
    }
}
