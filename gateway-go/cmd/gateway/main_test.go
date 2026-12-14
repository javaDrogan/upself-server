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
