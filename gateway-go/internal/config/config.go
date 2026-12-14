package config

import (
	"os"
	"strconv"
)

type Config struct {
	Port, Core, Redis, Password, AdminKey string
	RPS                                   int
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func Load() Config {
	rate, _ := strconv.Atoi(os.Getenv("RATE_LIMIT_RPS"))
	if rate < 1 {
		rate = 120
	}
	return Config{env("PORT", "8080"), env("CORE_JAVA_URL", "http://core-java:8081"), env("REDIS_ADDR", "redis:6379"), os.Getenv("REDIS_PASSWORD"), os.Getenv("UPSELF_ADMIN_KEY"), rate}
}
