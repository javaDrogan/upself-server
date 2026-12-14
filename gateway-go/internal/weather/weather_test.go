package weather

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

type transportFunc func(*http.Request) (*http.Response, error)

func (f transportFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

type exchange struct {
	host, path, query, body string
	status                  int
}

const forecastJSON = `{"current":{"temperature_2m":14.6,"relative_humidity_2m":66,"weather_code":3},"daily":{"uv_index_max":[3.6]}}`
const qqJSON = `{"ret":0,"province":"湖北省","city":"武汉市"}`

func forecast(lat, lon string) exchange {
	return exchange{
		host: "api.open-meteo.com", path: "/v1/forecast", body: forecastJSON,
		query: url.Values{
			"latitude": {lat}, "longitude": {lon}, "current": {"temperature_2m,relative_humidity_2m,weather_code"},
			"daily": {"uv_index_max"}, "timezone": {"Asia/Shanghai"}, "forecast_days": {"1"},
		}.Encode(),
	}
}

func testService(t *testing.T, exchanges ...exchange) (*Service, *time.Time) {
	t.Helper()
	index := 0
	client := &http.Client{Transport: transportFunc(func(r *http.Request) (*http.Response, error) {
		t.Helper()
		if index >= len(exchanges) {
			t.Fatalf("unexpected request %s", r.URL)
		}
		want := exchanges[index]
		index++
		if r.Method != "GET" || r.URL.Host != want.host || r.URL.Path != want.path ||
			(want.query != "" && r.URL.Query().Encode() != want.query) {
			t.Fatalf("request %d = %s %s, want GET %s%s?%s", index, r.Method, r.URL, want.host, want.path, want.query)
		}
		if _, ok := r.Context().Deadline(); !ok {
			t.Fatal("provider request has no deadline")
		}
		status := want.status
		if status == 0 {
			status = http.StatusOK
		}
		return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(want.body))}, nil
	})}
	t.Cleanup(func() {
		if index != len(exchanges) {
			t.Errorf("made %d requests, want %d", index, len(exchanges))
		}
	})
	// UTC+8 is already April and within the spring hint window.
	now := time.Date(2026, time.March, 31, 16, 7, 0, 0, time.UTC)
	return newService(client, func() time.Time { return now }), &now
}

func weatherRequest(t *testing.T, service *Service, query, remote, realIP, forwarded string) Reply {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/v1/weather?"+query, nil)
	req.RemoteAddr = remote
	req.Header.Set("X-Real-IP", realIP)
	req.Header.Set("X-Forwarded-For", forwarded)
	rec := httptest.NewRecorder()
	service.ServeHTTP(rec, req)
	var reply Reply
	if rec.Code != 200 || rec.Header().Get("Content-Type") != "application/json" || rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("reply = %d %v %s", rec.Code, rec.Header(), rec.Body)
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	return reply
}

func TestAutoLocation(t *testing.T) {
	qq := exchange{host: "r.inews.qq.com", path: "/api/ip2city", body: qqJSON}
	ipip := exchange{host: "myip.ipip.net", path: "/json", body: `{"ret":"ok","data":{"location":["中国","湖北","武汉"]}}`}
	public := exchange{host: "ip-api.com", path: "/json/8.8.8.8", query: "lang=zh-CN",
		body: `{"status":"success","city":"襄阳市","regionName":"湖北省","lat":32.01,"lon":112.12}`}
	failedPublic := public
	failedPublic.body = `{"status":"fail"}`
	for _, tc := range []struct {
		name, remote, realIP, forwarded, city, province string
		calls                                           []exchange
	}{
		{"loopback", "127.0.0.1:555", "", "", "武汉", "湖北省", []exchange{qq, forecast("30.5928", "114.3055")}},
		{"private proxy", "172.18.0.3:555", "192.168.1.2", "8.8.8.8", "武汉", "湖北省", []exchange{qq, forecast("30.5928", "114.3055")}},
		{"public real IP", "10.0.0.3:555", "8.8.8.8", "1.1.1.1", "襄阳", "湖北省", []exchange{public, forecast("32.01", "112.12")}},
		{"public forwarded IP", "10.0.0.3:555", "", "8.8.8.8, 10.1.2.3", "襄阳", "湖北省", []exchange{public, forecast("32.01", "112.12")}},
		{"public IP fallback", "8.8.8.8:555", "", "", "武汉", "湖北", []exchange{
			failedPublic, {host: qq.host, path: qq.path, status: 502}, ipip, forecast("30.5928", "114.3055"),
		}},
		{"IPIP province fallback", "[::1]:555", "", "", "北京", "北京", []exchange{
			{host: qq.host, path: qq.path, body: `{"ret":1}`},
			{host: ipip.host, path: ipip.path, body: `{"ret":"ok","data":{"location":["中国","北京",""]}}`},
			forecast("39.9042", "116.4074"),
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s, _ := testService(t, tc.calls...)
			reply := weatherRequest(t, s, "city=auto", tc.remote, tc.realIP, tc.forwarded)
			if reply.City != tc.city || reply.Province != tc.province || reply.ID != "auto_live" || !reply.AutoLocated {
				t.Fatalf("location = %+v", reply)
			}
			if reply.Source != "open-meteo" || reply.Temp != 15 || reply.Humidity != "66% 适中" ||
				reply.UV != "中等 (UV 4)" || reply.Condition != "阴天" || reply.Season != "春季" || reply.UpdatedAt != "00:07" {
				t.Fatalf("weather = %+v", reply)
			}
		})
	}
}

func TestGeocoding(t *testing.T) {
	reverse := exchange{
		host: "api.bigdatacloud.net", path: "/data/reverse-geocode-client",
		query: "latitude=32&localityLanguage=zh&longitude=112",
		body:  `{"city":"","locality":"襄阳市","principalSubdivision":"湖北省"}`,
	}
	forward := exchange{
		host: "geocoding-api.open-meteo.com", path: "/v1/search",
		query: "count=1&format=json&language=zh&name=" + url.QueryEscape("襄阳"),
		body:  `{"results":[{"name":"襄阳城区","latitude":32.02,"longitude":112.13}]}`,
	}
	for _, tc := range []struct {
		name, query, city string
		auto              bool
		calls             []exchange
	}{
		{"near Wuhan uses exact point", "lat=30.61&lon=114.34", "武汉", true, []exchange{forecast("30.61", "114.34")}},
		{"reverse locality", "lat=32&lon=112", "襄阳", true, []exchange{reverse, forecast("32", "112")}},
		{"reverse falls back to domestic IP", "lat=32&lon=112", "武汉", true, []exchange{
			{host: reverse.host, path: reverse.path, body: `{}`},
			{host: "r.inews.qq.com", path: "/api/ip2city", body: qqJSON}, forecast("32", "112"),
		}},
		{"coordinates without a name", "lat=32&lon=112", "当前位置", false, []exchange{
			{host: reverse.host, path: reverse.path, body: `{}`},
			{host: "r.inews.qq.com", path: "/api/ip2city", body: `{}`},
			{host: "myip.ipip.net", path: "/json", body: `{}`}, forecast("32", "112"),
		}},
		{"forward city", "city=" + url.QueryEscape(" 襄阳市 "), "襄阳城区", false, []exchange{forward, forecast("32.02", "112.13")}},
		{"explicit name with coordinates", "city=武汉&lat=31&lon=115", "武汉", false, []exchange{forecast("31", "115")}},
		{"invalid coordinates use explicit city", "city=武汉&lat=91&lon=114", "武汉", false, []exchange{forecast("30.5928", "114.3055")}},
		{"NaN uses explicit city", "city=武汉&lat=NaN&lon=114", "武汉", false, []exchange{forecast("30.5928", "114.3055")}},
		{"incomplete coordinates use explicit city", "city=武汉&lat=30", "武汉", false, []exchange{forecast("30.5928", "114.3055")}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s, _ := testService(t, tc.calls...)
			reply := weatherRequest(t, s, tc.query, "127.0.0.1:555", "", "")
			if reply.City != tc.city || reply.Source != "open-meteo" || reply.AutoLocated != tc.auto {
				t.Fatalf("reply = %+v", reply)
			}
		})
	}
}

func TestProviderFallbacks(t *testing.T) {
	incomplete := forecast("30.5928", "114.3055")
	incomplete.body = `{"current":{"temperature_2m":20},"daily":{"uv_index_max":[null]}}`
	wttr := exchange{host: "wttr.in", path: "/武汉", query: "format=%25t&m=", body: " -2°C\n"}
	t.Run("wttr supplies temperature", func(t *testing.T) {
		s, _ := testService(t, incomplete, wttr)
		reply := weatherRequest(t, s, "city=武汉", "", "", "")
		if reply.Source != "wttr.in" || reply.Temp != -2 || reply.Season != "冬季" || reply.UV != "弱 (UV 2)" || reply.Condition != "阴天" {
			t.Fatalf("reply = %+v", reply)
		}
	})
	t.Run("unavailable providers supply seasonal defaults", func(t *testing.T) {
		s, now := testService(t, incomplete, exchange{host: wttr.host, path: wttr.path, status: 503})
		*now = time.Date(2026, time.July, 1, 0, 0, 0, 0, time.UTC)
		reply := weatherRequest(t, s, "city=武汉", "", "", "")
		if reply.Source != "seasonal" || reply.Temp != 30 || reply.Season != "夏季" ||
			reply.Humidity != "75% 湿润" || reply.DressLayerHint == "" || reply.SkincareHint == "" || reply.FitnessHint == "" {
			t.Fatalf("reply = %+v", reply)
		}
	})
}

func TestCacheTTLAndRefresh(t *testing.T) {
	f := forecast("30.5928", "114.3055")
	s, now := testService(t, f, f, f, f)
	read := func(query string) Reply { return weatherRequest(t, s, query, "", "", "") }
	first := read("city=武汉市")
	*now = now.Add(cacheTTL - time.Minute)
	if got := read("city=武汉"); got != first {
		t.Fatalf("normalized city cache miss: %+v", got)
	}
	*now = now.Add(time.Minute)
	expired := read("city=武汉")
	if expired.UpdatedAt == first.UpdatedAt {
		t.Fatal("cache entry still used at TTL boundary")
	}
	for _, refresh := range []string{"1", "true"} {
		*now = now.Add(time.Minute)
		fresh := read("city=武汉&refresh=" + refresh)
		if fresh == expired || fresh != read("city=武汉") {
			t.Fatalf("refresh=%s did not replace cached reply: %+v", refresh, fresh)
		}
		expired = fresh
	}
}

func TestAutoCacheIsolation(t *testing.T) {
	s, _ := testService(t,
		exchange{host: "r.inews.qq.com", path: "/api/ip2city", body: qqJSON},
		forecast("30.5928", "114.3055"),
		exchange{host: "ip-api.com", path: "/json/8.8.8.8", body: `{"city":"广州"}`},
		forecast("23.1291", "113.2644"),
	)
	for _, tc := range []struct{ remote, city string }{
		{"127.0.0.1:555", "武汉"}, {"8.8.8.8:555", "广州"}, {"172.18.0.2:555", "武汉"}, {"8.8.8.8:666", "广州"},
	} {
		if reply := weatherRequest(t, s, "", tc.remote, "", ""); reply.City != tc.city {
			t.Fatalf("remote %s, reply = %+v", tc.remote, reply)
		}
	}
}

func TestCoordinateCache(t *testing.T) {
	s, _ := testService(t, forecast("30.59281", "114.30551"))
	read := func(query string) Reply { return weatherRequest(t, s, query, "", "", "") }
	first := read("lat=30.59281&lon=114.30551")
	if got := read("lat=30.59282&lon=114.30552"); got != first {
		t.Fatalf("rounded coordinate cache miss: %+v", got)
	}
}

func TestRejectLongCity(t *testing.T) {
	s, _ := testService(t)
	req := httptest.NewRequest(http.MethodGet, "/api/v1/weather?city="+url.QueryEscape(strings.Repeat("武", 27)), nil)
	rec := httptest.NewRecorder()
	s.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("HTTP %d, want 400", rec.Code)
	}
}

func TestConditionLabels(t *testing.T) {
	for want, codes := range map[string][]int{
		"晴朗": {0}, "多云": {1, 2, 900}, "阴天": {3}, "薄雾": {45, 48}, "细雨": {51, 53, 55, 56, 57},
		"降雨": {61, 63, 65, 66, 67, 80, 81, 82}, "降雪": {71, 73, 75, 77, 85, 86}, "雷阵雨": {95, 96, 99},
	} {
		for _, code := range codes {
			if got := conditionLabel(code); got != want {
				t.Errorf("conditionLabel(%d) = %s, want %s", code, got, want)
			}
		}
	}
}

func TestSeasonalHints(t *testing.T) {
	for _, tc := range []struct {
		temp  int
		month time.Month
		want  string
	}{
		{11, time.August, "冬季"}, {12, time.March, "春季"}, {25, time.June, "春季"},
		{25, time.July, "秋季"}, {26, time.January, "夏季"}, {12, time.February, "秋季"},
	} {
		season := seasonFor(tc.temp, tc.month)
		hints := seasonHints[season]
		if season != tc.want || hints.dress == "" || hints.skincare == "" || hints.fitness == "" {
			t.Errorf("seasonFor(%d, %v) = %s with %+v, want %s with all hints", tc.temp, tc.month, season, hints, tc.want)
		}
	}
	for value, want := range map[int]string{44: "44% 偏干", 45: "45% 适中", 70: "70% 适中", 71: "71% 湿润"} {
		if got := humidityLabel(value); got != want {
			t.Errorf("humidityLabel(%d) = %s, want %s", value, got, want)
		}
	}
	for value, want := range map[int]string{2: "弱 (UV 2)", 3: "中等 (UV 3)", 5: "中等 (UV 5)", 6: "强 (UV 6)", 7: "强 (UV 7)", 8: "极强 (UV 8)"} {
		if got := uvLabel(value); got != want {
			t.Errorf("uvLabel(%d) = %s, want %s", value, got, want)
		}
	}
}
