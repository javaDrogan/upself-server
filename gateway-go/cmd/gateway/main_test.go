package main

import (
	"encoding/json"
	"github.com/upself/upself-server/gateway-go/internal/config"
	"github.com/upself/upself-server/gateway-go/internal/feed"
	"github.com/upself/upself-server/gateway-go/internal/store"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

func TestFeed(t *testing.T) {
	handler := router(config.Load())
	for _, path := range []string{"?limit=12", "?domain=穿搭&creatorId=c1"} {
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, httptest.NewRequest("GET", "/api/v1/feed/recommend"+path, nil))
		var result struct{ Videos []feed.Video }
		if json.Unmarshal(response.Body.Bytes(), &result) != nil || len(result.Videos) != 5 {
			t.Fatal(response.Body)
		}
		for index, video := range result.Videos {
			if index > 0 && video.Minutes < result.Videos[index-1].Minutes || strings.Contains(path, "c1") && video.Creator != "c1" {
				t.Fatal(video)
			}
		}
	}
}

type transport http.HandlerFunc

func (handler transport) RoundTrip(request *http.Request) (*http.Response, error) {
	writer := httptest.NewRecorder()
	handler(writer, request)
	return writer.Result(), nil
}
func TestGuard(t *testing.T) {
	previous := http.DefaultTransport
	defer func() { http.DefaultTransport = previous }()
	http.DefaultTransport = transport(func(writer http.ResponseWriter, request *http.Request) {
		if request.URL.Path == "/api/v1/internal/tokens/verify" {
			send(writer, map[string]string{"tier": request.URL.Query().Get("code"), "status": "active"})
			return
		}
		writer.Write([]byte(request.Header.Get("X-Upself-Tier")))
	})
	handler := router(config.Config{Core: "http://core-java:8081", RPS: 120})
	for _, test := range []struct {
		path, token string
		status      int
	}{{"wallpaper", "", 403}, {"custom-menus", "VIP", 403}, {"wallpaper", "VIP", 200}, {"custom-menus", "PRO", 200}} {
		request := httptest.NewRequest("POST", "/api/v1/core/"+test.path, nil)
		request.Header.Set("X-Upself-Tier", "PRO")
		request.Header.Set("Authorization", "Bearer "+test.token)
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		if response.Code != test.status || response.Code == 200 && response.Body.String() != test.token {
			t.Fatal(test, response.Body)
		}
	}
}
func TestAdminGuard(t *testing.T) {
	previous := http.DefaultTransport
	defer func() { http.DefaultTransport = previous }()

	for _, test := range []struct {
		name, adminKey, provided, code, message string
		status                                  int
	}{
		{"unconfigured", "", "", "ADMIN_KEY_UNCONFIGURED", "服务端未配置 UPSELF_ADMIN_KEY 管理员密钥", http.StatusUnauthorized},
		{"missing header", "secret-key", "", "ADMIN_AUTH_REQUIRED", "管理员鉴权失败：请在请求头携带有效的 X-Admin-Key", http.StatusUnauthorized},
		{"wrong header", "secret-key", "wrong-key", "ADMIN_AUTH_REQUIRED", "管理员鉴权失败：请在请求头携带有效的 X-Admin-Key", http.StatusUnauthorized},
		{"valid header with whitespace", "secret-key", " secret-key ", "", "", http.StatusOK},
	} {
		t.Run(test.name, func(t *testing.T) {
			forwarded := false
			http.DefaultTransport = transport(func(writer http.ResponseWriter, request *http.Request) {
				forwarded = true
				if _, exists := request.Header["X-Admin-Key"]; exists {
					t.Error("X-Admin-Key was forwarded upstream")
				}
				writer.WriteHeader(http.StatusOK)
			})
			handler := router(config.Config{Core: "http://core-java:8081", RPS: 120, AdminKey: test.adminKey})
			request := httptest.NewRequest(http.MethodPost, "/api/v1/admin/tokens/issue", nil)
			if test.provided != "" {
				request.Header.Set("X-Admin-Key", test.provided)
			}
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, request)
			if response.Code != test.status || forwarded != (test.status == http.StatusOK) {
				t.Fatalf("status = %d, forwarded = %t, body = %s", response.Code, forwarded, response.Body)
			}
			if test.code != "" {
				var result struct{ Code, Message string }
				if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
					t.Fatal(err)
				}
				if result.Code != test.code || result.Message != test.message {
					t.Fatalf("unexpected error response: %+v", result)
				}
			}
		})
	}
}

func TestCounter(t *testing.T) {
	cache := &store.Store{Addr: "127.0.0.1:0"}
	var group sync.WaitGroup
	for range 100 {
		group.Add(1)
		go func() { defer group.Done(); cache.Action("lesson", "checkin", "user") }()
	}
	group.Wait()
	if count, streak := cache.Action("lesson", "checkin", "user"); count != 101 || streak != 1 {
		t.Fatal(count, streak)
	}
}
