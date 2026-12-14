package main

import (
	"context"
	"encoding/json"
	"github.com/upself/upself-server/gateway-go/internal/config"
	"github.com/upself/upself-server/gateway-go/internal/feed"
	"github.com/upself/upself-server/gateway-go/internal/middleware"
	"github.com/upself/upself-server/gateway-go/internal/store"
	"io"
	"log/slog"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

func send(writer http.ResponseWriter, value any) {
	writer.Header().Set("Content-Type", "application/json")
	json.NewEncoder(writer).Encode(value)
}
func weather(writer http.ResponseWriter, request *http.Request) {
	city := strings.ToLower(request.URL.Query().Get("city"))
	if city == "" {
		city = "shanghai"
	}
	if len(city) > 80 {
		writer.WriteHeader(400)
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), 2*time.Second)
	defer cancel()
	result := make(chan int, 1)
	go func() {
		defer close(result)
		lookup, err := http.NewRequestWithContext(ctx, "GET", "https://wttr.in/"+url.PathEscape(city)+"?format=%25t&m", nil)
		if err != nil {
			return
		}
		response, err := http.DefaultClient.Do(lookup)
		if err != nil {
			return
		}
		defer response.Body.Close()
		data, err := io.ReadAll(io.LimitReader(response.Body, 64))
		temp, parseErr := strconv.Atoi(strings.TrimSuffix(strings.TrimSpace(string(data)), "°C"))
		if response.StatusCode == 200 && err == nil && parseErr == nil {
			result <- temp
		}
	}()
	season := int(time.Now().Month()) % 12 / 3
	reply := map[string]any{"city": city, "source": "seasonal"}
	select {
	case temp, ok := <-result:
		if ok {
			reply["temp"] = temp
			reply["source"] = "wttr.in"
			if temp < 10 {
				season = 0
			} else if temp >= 26 {
				season = 2
			} else if time.Now().Month() < 8 {
				season = 1
			} else {
				season = 3
			}
		}
	case <-ctx.Done():
	}
	reply["season"] = []string{"冬季", "春季", "夏季", "秋季"}[season]
	reply["dressLayerHint"] = []string{"保暖三层叠穿", "轻薄外套", "透气单层", "针织叠穿"}[season]
	reply["skincareHint"] = []string{"加强保湿", "温和清洁", "补涂防晒", "屏障修护"}[season]
	reply["fitnessHint"] = []string{"延长热身", "户外快走", "避开高温", "渐进力量训练"}[season]
	send(writer, reply)
}
func router(cfg config.Config) http.Handler {
	mux := http.NewServeMux()
	cache := &store.Store{Addr: cfg.Redis, Password: cfg.Password}
	catalog := feed.New()
	mux.HandleFunc("GET /healthz", func(writer http.ResponseWriter, request *http.Request) {
		send(writer, map[string]any{"status": "ok", "service": "upself-gateway-go", "timestamp": time.Now().Unix()})
	})
	mux.HandleFunc("GET /api/v1/weather", weather)
	mux.HandleFunc("GET /api/v1/feed/recommend", func(writer http.ResponseWriter, request *http.Request) {
		query := request.URL.Query()
		limit, _ := strconv.Atoi(query.Get("limit"))
		send(writer, catalog.Recommend(query.Get("domain"), query.Get("creatorId"), limit))
	})
	mux.HandleFunc("POST /api/v1/crawler/parse-creator", func(writer http.ResponseWriter, request *http.Request) {
		var input feed.Import
		if json.NewDecoder(http.MaxBytesReader(writer, request.Body, 4096)).Decode(&input) != nil {
			writer.WriteHeader(400)
			return
		}
		result := catalog.Parse(input)
		if result == nil {
			writer.WriteHeader(400)
			return
		}
		send(writer, result)
	})
	mux.HandleFunc("POST /api/v1/interact/action", func(writer http.ResponseWriter, request *http.Request) {
		var input struct{ TargetID, Action, UserID string }
		if json.NewDecoder(http.MaxBytesReader(writer, request.Body, 4096)).Decode(&input) != nil || input.TargetID == "" || (input.Action != "like" && input.Action != "save" && input.Action != "checkin") {
			writer.WriteHeader(400)
			return
		}
		if input.UserID == "" {
			input.UserID = "default"
		}
		count, streak := cache.Action(input.TargetID, input.Action, input.UserID)
		send(writer, map[string]any{"action": input.Action, "count": count, "streak": streak})
	})
	target, err := url.Parse(cfg.Core)
	if err != nil || target.Host == "" {
		panic("invalid CORE_JAVA_URL")
	}
	proxy := httputil.NewSingleHostReverseProxy(target)
	mux.Handle("/api/v1/core/", proxy)
	mux.Handle("/api/v1/admin/", proxy)
	return middleware.Guard(cfg, cache, mux)
}
func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	cfg := config.Load()
	server := http.Server{Addr: ":" + cfg.Port, Handler: router(cfg), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 45 * time.Second, IdleTimeout: 60 * time.Second}
	if err := server.ListenAndServe(); err != nil {
		slog.Error("gateway", "error", err)
		os.Exit(1)
	}
}
