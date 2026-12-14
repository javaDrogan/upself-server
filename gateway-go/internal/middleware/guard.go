package middleware

import (
	"crypto/subtle"
	"encoding/json"
	"github.com/upself/upself-server/gateway-go/internal/config"
	"github.com/upself/upself-server/gateway-go/internal/store"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type Token struct {
	Tier, Status string
	ExpiresAt    *time.Time
}

func resolve(request *http.Request, cache *store.Store, core, code string) string {
	if code == "" || len(code) > 64 {
		return "FREE"
	}
	var token Token
	if value, _ := cache.Run("GET", "upself:token:"+code); value == "" || json.Unmarshal([]byte(value), &token) != nil || token.Status == "" {
		lookup, err := http.NewRequestWithContext(request.Context(), "GET", core+"/api/v1/internal/tokens/verify?code="+url.QueryEscape(code), nil)
		if err != nil {
			return "FREE"
		}
		response, err := (&http.Client{Timeout: 2 * time.Second}).Do(lookup)
		if err != nil {
			return "FREE"
		}
		defer response.Body.Close()
		token = Token{}
		if response.StatusCode != 200 || json.NewDecoder(response.Body).Decode(&token) != nil {
			return "FREE"
		}
	}
	if token.Status == "active" && (token.Tier == "VIP" || token.Tier == "PRO") && (token.ExpiresAt == nil || time.Now().Before(*token.ExpiresAt)) {
		return token.Tier
	}
	return "FREE"
}

type bucket struct {
	tokens float64
	last   time.Time
}
type response struct {
	http.ResponseWriter
	status int
}

func (writer *response) WriteHeader(status int) {
	writer.status = status
	writer.ResponseWriter.WriteHeader(status)
}
func Guard(cfg config.Config, cache *store.Store, next http.Handler) http.Handler {
	var mu sync.Mutex
	clients := map[string]bucket{}
	var sequence atomic.Uint64
	cleanup := time.Now()
	return http.HandlerFunc(func(raw http.ResponseWriter, request *http.Request) {
		writer := &response{raw, 200}
		now := time.Now()
		id := strconv.FormatInt(now.UnixNano(), 36) + "-" + strconv.FormatUint(sequence.Add(1), 36)
		path := request.URL.Path
		defer func() {
			if strings.Contains(path, "/tokens/") {
				path = "/tokens/[redacted]"
			}
			slog.Info("access", "id", id, "method", request.Method, "path", path, "status", writer.status, "elapsedMs", time.Since(now).Milliseconds())
		}()
		headers := writer.Header()
		headers.Set("X-Request-ID", id)
		request.Header.Set("X-Request-ID", id)
		headers.Set("Access-Control-Allow-Origin", "*")
		headers.Set("Access-Control-Allow-Headers", "Authorization,Content-Type,X-Upself-Token,X-Admin-Key")
		headers.Set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
		if request.Method == "OPTIONS" {
			writer.WriteHeader(204)
			return
		}
		reject := func(status int, code, message string) {
			headers.Set("Content-Type", "application/json")
			writer.WriteHeader(status)
			json.NewEncoder(writer).Encode(map[string]string{"code": code, "message": message})
		}
		ip, _, _ := net.SplitHostPort(request.RemoteAddr)
		if net.ParseIP(ip).IsPrivate() && net.ParseIP(request.Header.Get("X-Real-IP")) != nil {
			ip = request.Header.Get("X-Real-IP")
		}
		mu.Lock()
		if now.Sub(cleanup) > time.Minute {
			for key, item := range clients {
				if now.Sub(item.last) > time.Minute {
					delete(clients, key)
				}
			}
			cleanup = now
		}
		entry := clients[ip]
		rate := float64(cfg.RPS)
		entry.tokens = min(rate, entry.tokens+now.Sub(entry.last).Seconds()*rate)
		entry.last = now
		allowed := entry.tokens >= 1
		if allowed {
			entry.tokens--
		}
		clients[ip] = entry
		mu.Unlock()
		if !allowed {
			reject(429, "LIMIT", "请求过于频繁")
			return
		}
		if strings.HasPrefix(path, "/api/v1/admin/") {
			if cfg.AdminKey == "" {
				reject(401, "ADMIN_KEY_UNCONFIGURED", "服务端未配置 UPSELF_ADMIN_KEY 管理员密钥")
				return
			}
			provided := strings.TrimSpace(request.Header.Get("X-Admin-Key"))
			if subtle.ConstantTimeCompare([]byte(cfg.AdminKey), []byte(provided)) != 1 {
				reject(401, "ADMIN_AUTH_REQUIRED", "管理员鉴权失败：请在请求头携带有效的 X-Admin-Key")
				return
			}
		}
		request.Header.Del("X-Admin-Key")
		code := strings.TrimSpace(request.Header.Get("X-Upself-Token"))
		if auth := strings.Fields(request.Header.Get("Authorization")); code == "" && len(auth) == 2 && strings.EqualFold(auth[0], "Bearer") {
			code = auth[1]
		}
		tier := "FREE"
		if strings.HasPrefix(path, "/api/v1/core/") {
			tier = resolve(request, cache, cfg.Core, code)
		}
		request.Header.Set("X-Upself-Tier", tier)
		request.Header.Set("X-Upself-Token", code)
		if path == "/api/v1/core/wallpaper" && request.Method == "POST" && tier == "FREE" {
			reject(403, "VIP_REQUIRED", "自定义背景图仅限 VIP/PRO 订阅会员使用")
			return
		}
		if strings.HasPrefix(path, "/api/v1/core/custom-menus") && (request.Method == "POST" || request.Method == "DELETE") && tier != "PRO" {
			reject(403, "PRO_REQUIRED", "三大分组自定义菜单扩展仅限 PRO 会员使用")
			return
		}
		next.ServeHTTP(writer, request)
	})
}
