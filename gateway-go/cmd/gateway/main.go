package main

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"strconv"
	"time"

	"github.com/upself/upself-server/gateway-go/internal/config"
	"github.com/upself/upself-server/gateway-go/internal/feed"
	"github.com/upself/upself-server/gateway-go/internal/middleware"
	"github.com/upself/upself-server/gateway-go/internal/store"
	"github.com/upself/upself-server/gateway-go/internal/weather"
)

func send(writer http.ResponseWriter, value any) {
	writer.Header().Set("Content-Type", "application/json")
	json.NewEncoder(writer).Encode(value)
}
func router(cfg config.Config) http.Handler {
	mux := http.NewServeMux()
	cache := &store.Store{Addr: cfg.Redis, Password: cfg.Password}
	catalog := feed.New()
	mux.HandleFunc("GET /healthz", func(writer http.ResponseWriter, request *http.Request) {
		send(writer, map[string]any{"status": "ok", "service": "upself-gateway-go", "timestamp": time.Now().Unix()})
	})
	mux.HandleFunc("GET /api/v1/weather", weather.NewService().ServeHTTP)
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
