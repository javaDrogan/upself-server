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
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

record Health(String status, String service) {}
record ProfileRequest(@NotBlank @Pattern(regexp="男|女") String gender, @Min(1) @Max(120) int age,
                      @Min(50) @Max(260) int height, @Min(10) @Max(500) double weight,
                      @Positive int chest, @Positive int waist, @Positive int hip,
                      @Pattern(regexp="dark|light") String theme) {}
record Wallpaper(boolean enabled, @NotBlank @Pattern(regexp="upload|preset|none|url") String mode,
                 @Size(max=7500000) String imageUrl, @Size(max=4096) String cssBg,
                 @DecimalMin("0") @DecimalMax("1") double opacity) {}
record BodyProfile(String gender, int age, int height, double weight, int chest, int waist, int hip,
                   String theme, Wallpaper wallpaper, double bmi, long bmr, long tdee, String bodyShape) {
    static BodyProfile calculate(ProfileRequest body, Wallpaper wallpaper) {
        // 1. 使用厘米和千克计算基础代谢与日消耗。
        boolean male = "男".equals(body.gender());
        long bmr = Math.round(10 * body.weight() + 6.25 * body.height() - 5 * body.age() + (male ? 5 : -161));
        double bmi = Math.round(body.weight() / Math.pow(body.height() / 100.0, 2) * 10) / 10.0;
        // 2. 采用与三维预览一致的腰臀比、胸腰比阈值。
        double ratio = (double) body.waist() / body.hip();
        double chestRatio = (double) body.chest() / body.waist();
        String shape = "H型匀称身形";
        if (male && chestRatio >= 1.22) shape = "倒三角挺拔身形";
        if (!male && ratio <= 0.78) shape = "高腰匀称修长型";
        if (!male && ratio <= 0.74 && chestRatio >= 1.25) shape = "X型沙漏曲线身形";
        return new BodyProfile(body.gender(), body.age(), body.height(), body.weight(), body.chest(), body.waist(),
                body.hip(), body.theme(), wallpaper, bmi, bmr, Math.round(bmr * 1.46), shape);
    }
}
record GarmentRequest(@NotBlank @Size(max=128) String name, @NotBlank @Size(max=32) String category,
                      @Size(max=64) String brand, @Size(max=64) String fabric, @Size(max=64) String style,
                      @NotEmpty @Size(max=4) List<@NotBlank @Size(max=16) String> seasons, @Size(max=32) String color) {}
record Garment(String id, String name, String category, String brand, String fabric, String style,
               List<String> seasons, String color) {}
record Outfit(String season, List<Garment> items, String missingTip) {}
record Routine(String season, String tier, List<String> amSteps, List<String> pmSteps, String conflictWarning) {}
record Plan(String season, String fitStyle, List<String> workout, long tdee, long targetKcal,
            long carbsG, long proteinG, long fatG, List<String> meals) {}

@RestController
@RequestMapping("/api/v1/core")
public class LifestyleController {
    private final JdbcTemplate database;
    private final ObjectMapper json;
    private final SubscriptionService subscriptions;

    LifestyleController(JdbcTemplate database, ObjectMapper json, SubscriptionService subscriptions) {
        this.database = database;
        this.json = json;
        this.subscriptions = subscriptions;
    }

    @GetMapping("/health")
    public Health health() { return new Health("ok", "upself-core-java"); }

    @GetMapping("/profile")
    public BodyProfile profile(@RequestHeader(value="X-Upself-Token", defaultValue="") String code) {
        // 1. 根据会员状态控制自定义背景的读取。
        boolean member = !"FREE".equals(subscriptions.current(code).tier());
        // 2. 加载默认账户档案，首次访问使用原型初始参数。
        return database.query("SELECT * FROM body_profiles WHERE user_id='default'", (row, index) -> {
            ProfileRequest body = new ProfileRequest(row.getString("gender"), row.getInt("age"), row.getInt("height"),
                    row.getDouble("weight"), row.getInt("chest"), row.getInt("waist"), row.getInt("hip"), row.getString("theme"));
            String background = row.getString("wallpaper_json");
            try {
                return BodyProfile.calculate(body, member && background != null ? json.readValue(background, Wallpaper.class) : null);
            } catch (JsonProcessingException exception) {
                throw new IllegalStateException(exception);
            }
        }).stream().findFirst().orElseGet(() -> BodyProfile.calculate(new ProfileRequest("男",26,176,72,96,82,95,"dark"), null));
    }

    @PutMapping("/profile")
    public BodyProfile save(@Valid @RequestBody ProfileRequest body,
                            @RequestHeader(value="X-Upself-Token", defaultValue="") String code) {
        database.update("""
                INSERT INTO body_profiles(user_id,gender,age,height,weight,chest,waist,hip,theme,updated_at)
                VALUES('default',?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET
                gender=EXCLUDED.gender,age=EXCLUDED.age,height=EXCLUDED.height,weight=EXCLUDED.weight,
                chest=EXCLUDED.chest,waist=EXCLUDED.waist,hip=EXCLUDED.hip,theme=EXCLUDED.theme,updated_at=CURRENT_TIMESTAMP
                """, body.gender(), body.age(), body.height(), body.weight(), body.chest(), body.waist(), body.hip(),
                body.theme() == null ? "dark" : body.theme());
        return profile(code);
    }

    @PostMapping("/wallpaper")
    public Wallpaper wallpaper(@Valid @RequestBody Wallpaper wallpaper,
                               @RequestHeader(value="X-Upself-Token", defaultValue="") String code) throws JsonProcessingException {
        // 1. 再次检查数据库中的订阅，防止缓存滞后。
        if ("FREE".equals(subscriptions.current(code).tier())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "VIP_REQUIRED");
        // 2. 首次设置背景时补齐档案，已有档案仅更新背景。
        database.update("""
                INSERT INTO body_profiles(user_id,gender,age,height,weight,chest,waist,hip,theme,wallpaper_json,updated_at)
                VALUES('default','男',26,176,72,96,82,95,'dark',?,CURRENT_TIMESTAMP)
                ON CONFLICT(user_id) DO UPDATE SET wallpaper_json=EXCLUDED.wallpaper_json,updated_at=CURRENT_TIMESTAMP
                """, json.writeValueAsString(wallpaper));
        return wallpaper;
    }

    @GetMapping("/wardrobe")
    public List<Garment> wardrobe() {
        return database.query("SELECT * FROM wardrobe_items WHERE user_id='default' ORDER BY created_at DESC",
                (row, index) -> new Garment(row.getString("id"), row.getString("name"), row.getString("category"),
                        row.getString("brand"), row.getString("fabric"), row.getString("style"),
                        List.of(row.getString("seasons").split(",")), row.getString("color")));
    }

    @PostMapping("/wardrobe")
    public Garment add(@Valid @RequestBody GarmentRequest item) {
        String id = UUID.randomUUID().toString();
        database.update("""
                INSERT INTO wardrobe_items(id,user_id,name,category,brand,fabric,style,seasons,color,created_at)
                VALUES(?,'default',?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
                """, id, item.name(), item.category(), item.brand(), item.fabric(), item.style(), String.join(",",item.seasons()), item.color());
        return new Garment(id,item.name(),item.category(),item.brand(),item.fabric(),item.style(),item.seasons(),item.color());
    }

    @GetMapping("/wardrobe/ootd")
    public Outfit outfit(@RequestParam(defaultValue="冬季") String season) {
        // 1. 筛选当季衣物并按从外到内的顺序选择最近入库单品。
        List<Garment> available = wardrobe().stream().filter(item -> item.seasons().contains(season) || item.seasons().contains("四季")).toList();
        List<Garment> chosen = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        List<String> layers = switch (season) {
            case "夏季" -> List.of("内搭","下装");
            case "春季","秋季" -> List.of("外套","内搭","下装");
            default -> List.of("外套","中层","内搭","下装");
        };
        // 2. 缺少的层次单独提示，不用其他类别替代。
        for (String layer : layers) {
            available.stream().filter(item -> item.category().contains(layer)).findFirst()
                    .ifPresentOrElse(chosen::add, () -> missing.add(layer));
        }
        return new Outfit(season, chosen, missing.isEmpty() ? "搭配完整" : "建议补充" + String.join("、", missing));
    }

    @GetMapping("/skincare")
    public Routine skincare(@RequestParam(defaultValue="冬季") String season, @RequestParam(defaultValue="基础") String tier,
                            @RequestParam(defaultValue="") String ingredients) {
        String cream = switch (season) {
            case "夏季" -> "轻薄保湿乳";
            case "春季" -> "温和舒缓乳";
            case "秋季" -> "屏障修护霜";
            default -> "滋润保湿霜";
        };
        boolean conflict = (ingredients.contains("A醇") || ingredients.contains("视黄醇")) &&
                (ingredients.contains("水杨酸") || ingredients.contains("果酸"));
        return new Routine(season, tier, List.of("温和清洁", cream, "防晒"),
                List.of("卸妆洁面", tier.contains("进阶") ? "保湿精华" : "保湿乳", cream),
                conflict ? "检测到酸类与视黄醇叠加，请分开使用" : "当前方案未发现酸类与视黄醇叠加");
    }

    @GetMapping("/fitness-diet")
    public Plan fitness(@RequestParam(defaultValue="冬季") String season, @RequestParam(defaultValue="力量塑形") String fitStyle) {
        // 1. 实时读取身体档案，根据训练目标计算能量与营养素。
        long tdee = profile("").tdee();
        boolean strength = fitStyle.contains("力量");
        long energy = tdee + (strength ? 180 : fitStyle.contains("燃脂") ? -250 : 0);
        double protein = strength ? 0.29 : 0.25;
        // 2. 按季节选择热身、主训练和餐食示例。
        String warmup = switch (season) {
            case "夏季" -> "室内低强度热身，及时补水";
            case "春季" -> "户外快走热身";
            case "秋季" -> "慢跑与动态拉伸";
            default -> "室内肩髋动态热身 10 分钟";
        };
        return new Plan(season, fitStyle, List.of(warmup, strength ? "深蹲、划船各 3 组" : "低冲击有氧 20 分钟", "放松拉伸"),
                tdee, energy, Math.round(energy * (0.75 - protein) / 4), Math.round(energy * protein / 4), Math.round(energy * 0.25 / 9),
                List.of("早餐 · 鸡蛋燕麦", "午餐 · 鸡肉杂粮饭", "夏季".equals(season) ? "晚餐 · 豆腐蔬菜凉面" : "晚餐 · 番茄牛腩配米饭"));
    }
}
