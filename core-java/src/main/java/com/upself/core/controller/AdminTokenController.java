package com.upself.core.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

record IssueRequest(@NotBlank @Pattern(regexp="TMP|LONG|临时令牌|长期令牌") String kind,
                    @NotBlank @Pattern(regexp="VIP|PRO") String tier,
                    @Size(max=64) String durationLabel, @Min(0) @Max(36500) Integer durationDays,
                    @Digits(integer=8, fraction=2) @PositiveOrZero BigDecimal price, @Size(max=255) String note) {}
record RedeemRequest(@NotBlank @Size(max=64) String code) {}
record TokenView(String code, String kind, String durationLabel, int durationDays, String tier, BigDecimal price,
                 String status, String note, Instant expiresAt, Instant createdAt) {
    Membership membership() {
        return new Membership(code, tier, kind, durationLabel, status, expiresAt);
    }
}
record Membership(String code, String tier, String kind, String durationLabel, String status, Instant expiresAt) {}
record TokenSummary(int totalCount, long unusedCount, long activeCount, BigDecimal totalRevenue, List<TokenView> tokens) {}

@RestController
@RequestMapping("/api/v1")
public class AdminTokenController {
    private final SubscriptionService subscriptions;

    AdminTokenController(SubscriptionService subscriptions) {
        this.subscriptions = subscriptions;
    }

    @GetMapping("/admin/tokens")
    public TokenSummary summary() { return subscriptions.summary(); }

    @PostMapping("/admin/tokens/issue")
    public TokenView issue(@Valid @RequestBody IssueRequest request) { return subscriptions.issue(request); }

    @PostMapping("/admin/tokens/{code}/revoke")
    public TokenView revoke(@PathVariable String code) { return subscriptions.revoke(code); }

    @PostMapping("/core/tokens/redeem")
    public Membership redeem(@Valid @RequestBody RedeemRequest request) { return subscriptions.redeem(request.code()); }

    @GetMapping("/internal/tokens/verify")
    public Membership verify(@RequestParam String code) { return subscriptions.find(code).membership(); }

    @GetMapping("/core/membership")
    public Membership membership(@RequestHeader(value="X-Upself-Token", defaultValue="") String code) {
        return subscriptions.current(code);
    }
}

@Service
class SubscriptionService {
    private final JdbcTemplate database;
    private final StringRedisTemplate redis;
    private final ObjectMapper json;
    private final boolean sync;
    private final SecureRandom random = new SecureRandom();
    private final RowMapper<TokenView> mapper = (row, index) -> {
        Timestamp expiry = row.getTimestamp("expires_at");
        String status = row.getString("status");
        if (!"revoked".equals(status) && expiry != null && !expiry.toInstant().isAfter(Instant.now())) status = "expired";
        return new TokenView(row.getString("code"), row.getString("kind"), row.getString("duration_label"),
                row.getInt("duration_days"), row.getString("tier"), row.getBigDecimal("price"), status,
                row.getString("note"), expiry == null ? null : expiry.toInstant(), row.getTimestamp("created_at").toInstant());
    };

    SubscriptionService(JdbcTemplate database, StringRedisTemplate redis, ObjectMapper json,
                        @Value("${REDIS_ENABLED:true}") boolean sync) {
        this.database = database;
        this.redis = redis;
        this.json = json;
        this.sync = sync;
    }

    TokenSummary summary() {
        // 1. 按签发时间查询台账，映射时计算到期状态。
        List<TokenView> tokens = database.query("SELECT * FROM subscription_tokens ORDER BY created_at DESC", mapper);
        // 2. 仅统计已核销订单，吊销不自动退款。
        BigDecimal revenue = database.queryForObject("SELECT COALESCE(SUM(price),0) FROM subscription_tokens WHERE redeemed_by IS NOT NULL", BigDecimal.class);
        return new TokenSummary(tokens.size(), tokens.stream().filter(item -> "unused".equals(item.status())).count(),
                tokens.stream().filter(item -> "active".equals(item.status())).count(), revenue, tokens);
    }

    TokenView issue(IssueRequest request) {
        // 1. 临时卡必须指定有效天数，长期卡支持年卡和永久卡。
        boolean temporary = List.of("TMP", "临时令牌").contains(request.kind());
        int days = request.durationDays() == null ? 0 : request.durationDays();
        if (temporary && days == 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "临时卡需要天数");
        String label = request.durationLabel() == null ? (days == 0 ? "永久有效" : days + "天") : request.durationLabel();
        // 2. 生成随机码，按主键去重并写入未核销台账。
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        StringBuilder code = new StringBuilder(temporary ? "UP-TMP-" : "UP-LONG-").append(request.tier()).append('-');
        random.ints(6, 0, alphabet.length()).forEach(index -> code.append(alphabet.charAt(index)));
        database.update("""
                INSERT INTO subscription_tokens(code,kind,duration_label,duration_days,tier,price,status,note,created_at)
                VALUES(?,?,?,?,?,?,'unused',?,CURRENT_TIMESTAMP)
                """, code.toString(), temporary ? "临时令牌" : "长期令牌", label, days, request.tier(),
                request.price() == null ? BigDecimal.ZERO : request.price(), request.note());
        return refresh(code.toString());
    }

    Membership redeem(String code) {
        // 1. 查询有效期配置，拒绝重复核销或已吊销的卡。
        TokenView token = find(code);
        if (!"unused".equals(token.status())) throw new ResponseStatusException(HttpStatus.CONFLICT);
        Timestamp expiry = token.durationDays() == 0 ? null : Timestamp.from(Instant.now().plus(token.durationDays(), ChronoUnit.DAYS));
        // 2. 条件更新保证并发请求仅一次成功，提交后同步缓存。
        int changed = database.update("""
                UPDATE subscription_tokens SET status='active', redeemed_by='default', expires_at=?
                WHERE code=? AND status='unused' AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP)
                """, expiry, code);
        if (changed != 1) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return refresh(code).membership();
    }

    TokenView revoke(String code) {
        database.update("UPDATE subscription_tokens SET status='revoked' WHERE code=?", code);
        return refresh(code);
    }

    TokenView find(String code) {
        return database.query("SELECT * FROM subscription_tokens WHERE code=?", mapper, code).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    Membership current(String code) {
        if (!code.isBlank()) {
            var active = database.query("SELECT * FROM subscription_tokens WHERE code=?", mapper, code).stream()
                    .filter(token -> "active".equals(token.status())).findFirst();
            if (active.isPresent()) return active.get().membership();
        }
        return new Membership(null, "FREE", "免费基础版", "未订阅", "inactive", null);
    }

    void requirePro(String code) {
        if (!"PRO".equals(current(code).tier())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "PRO_REQUIRED");
    }

    private TokenView refresh(String code) {
        // 1. 重新读取已提交状态，避免缓存未完成的交易。
        TokenView token = find(code);
        // 2. 缓存短期授权快照，Redis 异常时核心写接口仍从数据库鉴权。
        if (sync) {
            try {
                redis.opsForValue().set("upself:token:" + code, json.writeValueAsString(token.membership()), Duration.ofSeconds(60));
            } catch (DataAccessException | JsonProcessingException ignored) {
                return token;
            }
        }
        return token;
    }
}
