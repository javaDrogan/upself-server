package weather

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const (
	cacheTTL        = 10 * time.Minute
	lookupTimeout   = 2 * time.Second
	forecastTimeout = 2500 * time.Millisecond
)

var chinaTime = time.FixedZone("UTC+8", 8*60*60)

type Reply struct {
	ID             string `json:"id"`
	City           string `json:"city"`
	Province       string `json:"province,omitempty"`
	Season         string `json:"season"`
	Temp           int    `json:"temp"`
	Humidity       string `json:"humidity"`
	UV             string `json:"uv"`
	Condition      string `json:"condition"`
	DressLayerHint string `json:"dressLayerHint"`
	SkincareHint   string `json:"skincareHint"`
	FitnessHint    string `json:"fitnessHint"`
	Source         string `json:"source"`
	AutoLocated    bool   `json:"autoLocated"`
	UpdatedAt      string `json:"updatedAt"`
}

type coordinates struct{ lat, lon float64 }

func (c coordinates) valid() bool {
	return math.Abs(c.lat) <= 90 && math.Abs(c.lon) <= 180
}

func (c coordinates) query() url.Values {
	return url.Values{
		"latitude":  {strconv.FormatFloat(c.lat, 'f', -1, 64)},
		"longitude": {strconv.FormatFloat(c.lon, 'f', -1, 64)},
	}
}

var knownCities = map[string]coordinates{
	"武汉": {30.5928, 114.3055},
	"上海": {31.2304, 121.4737},
	"北京": {39.9042, 116.4074},
	"深圳": {22.5431, 114.0579},
	"广州": {23.1291, 113.2644},
	"成都": {30.5728, 104.0668},
	"杭州": {30.2741, 120.1551},
	"南京": {32.0603, 118.7969},
	"西安": {34.3416, 108.9398},
	"重庆": {29.5630, 106.5516},
	"长沙": {28.2282, 112.9388},
	"郑州": {34.7466, 113.6253},
	"苏州": {31.2989, 120.5853},
	"天津": {39.3434, 117.3616},
	"青岛": {36.0671, 120.3826},
	"厦门": {24.4798, 118.0894},
	"合肥": {31.8206, 117.2272},
	"南昌": {28.6820, 115.8579},
}

type cachedReply struct {
	reply     Reply
	expiresAt time.Time
}

type Service struct {
	client *http.Client
	now    func() time.Time

	mu        sync.Mutex
	cache     map[string]cachedReply
	nextSweep time.Time
}

func NewService() *Service {
	return newService(http.DefaultClient, time.Now)
}

func newService(client *http.Client, now func() time.Time) *Service {
	return &Service{client: client, now: now, cache: make(map[string]cachedReply)}
}

func normalizeCity(raw string) string {
	city := strings.TrimSpace(raw)
	if utf8.RuneCountInString(city) > 2 {
		city = strings.TrimSuffix(strings.TrimSuffix(city, "市"), "地区")
	}
	return city
}

func (s *Service) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	city := query.Get("city")
	if len(city) > 80 {
		http.Error(w, "city exceeds 80 bytes", http.StatusBadRequest)
		return
	}
	city = normalizeCity(city)
	auto := city == "" || strings.EqualFold(city, "auto")
	if auto {
		city = ""
	}

	lat, latErr := strconv.ParseFloat(query.Get("lat"), 64)
	lon, lonErr := strconv.ParseFloat(query.Get("lon"), 64)
	point := coordinates{lat, lon}
	hasPoint := latErr == nil && lonErr == nil && point.valid()
	var ip net.IP
	key := "city:" + city
	switch {
	case hasPoint:
		key = fmt.Sprintf("coords:%.3f,%.3f:%s", lat, lon, city)
	case auto:
		key = "auto:domestic"
		ip = publicClientIP(r)
		if ip != nil {
			key = "auto:" + ip.String()
		}
	}

	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	refresh := query.Get("refresh")
	if refresh != "1" && refresh != "true" {
		s.mu.Lock()
		entry, found := s.cache[key]
		s.mu.Unlock()
		if found && s.now().Before(entry.expiresAt) {
			json.NewEncoder(w).Encode(entry.reply)
			return
		}
	}

	ctx := r.Context()
	var province string
	switch {
	case hasPoint && auto:
		city, province = s.reverseCity(ctx, point)
	case auto:
		city, province, point, hasPoint = s.locateIP(ctx, ip)
	}
	if !hasPoint && city != "" {
		city, point, hasPoint = s.forwardCity(ctx, city)
	}
	reply := s.fetchWeather(ctx, city, province, point, hasPoint, auto)

	if ctx.Err() == nil {
		now := s.now()
		s.mu.Lock()
		if !now.Before(s.nextSweep) {
			for key, entry := range s.cache {
				if !now.Before(entry.expiresAt) {
					delete(s.cache, key)
				}
			}
			s.nextSweep = now.Add(cacheTTL)
		}
		s.cache[key] = cachedReply{reply, now.Add(cacheTTL)}
		s.mu.Unlock()
	}
	json.NewEncoder(w).Encode(reply)
}

func publicClientIP(r *http.Request) net.IP {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	forwarded, _, _ := strings.Cut(r.Header.Get("X-Forwarded-For"), ",")
	for _, candidate := range []string{r.Header.Get("X-Real-IP"), forwarded, host} {
		ip := net.ParseIP(strings.TrimSpace(candidate))
		if ip != nil {
			if ip.IsGlobalUnicast() && !ip.IsPrivate() {
				return ip
			}
			return nil
		}
	}
	return nil
}

func (s *Service) locateIP(ctx context.Context, ip net.IP) (city, province string, point coordinates, hasPoint bool) {
	if ip != nil {
		var result struct {
			Status     string
			City       string
			RegionName string
			Lat, Lon   *float64
		}
		endpoint := "http://ip-api.com/json/" + url.PathEscape(ip.String()) + "?lang=zh-CN"
		if s.readJSON(ctx, lookupTimeout, endpoint, &result) && result.Status != "fail" {
			if city = normalizeCity(result.City); city != "" {
				province = result.RegionName
				if known, ok := knownCities[city]; ok {
					return city, province, known, true
				}
				if result.Lat != nil && result.Lon != nil {
					point = coordinates{*result.Lat, *result.Lon}
					hasPoint = point.valid()
				}
				return city, province, point, hasPoint
			}
		}
	}
	city, province = s.domesticCity(ctx)
	return city, province, coordinates{}, false
}

func (s *Service) domesticCity(ctx context.Context) (city, province string) {
	var qq struct {
		Ret      *int
		City     string
		Province string
	}
	if s.readJSON(ctx, lookupTimeout, "https://r.inews.qq.com/api/ip2city", &qq) && qq.Ret != nil && *qq.Ret == 0 {
		if city = normalizeCity(qq.City); city != "" {
			return city, qq.Province
		}
	}
	var ipip struct {
		Ret  string
		Data struct{ Location []string }
	}
	if s.readJSON(ctx, lookupTimeout, "https://myip.ipip.net/json", &ipip) && ipip.Ret == "ok" && len(ipip.Data.Location) > 1 {
		province = ipip.Data.Location[1]
		if len(ipip.Data.Location) > 2 {
			city = normalizeCity(ipip.Data.Location[2])
		}
		if city == "" {
			city = normalizeCity(province)
		}
	}
	return city, province
}

func (s *Service) reverseCity(ctx context.Context, point coordinates) (city, province string) {
	minDistance := 0.45
	for name, known := range knownCities {
		distance := math.Hypot(point.lat-known.lat, point.lon-known.lon)
		if distance <= minDistance {
			city, minDistance = name, distance
		}
	}
	if city != "" {
		return city, ""
	}
	query := point.query()
	query.Set("localityLanguage", "zh")
	var result struct {
		City, Locality, PrincipalSubdivision string
	}
	if s.readJSON(ctx, lookupTimeout, "https://api.bigdatacloud.net/data/reverse-geocode-client?"+query.Encode(), &result) {
		for _, name := range []string{result.City, result.Locality} {
			if city = normalizeCity(name); city != "" {
				return city, result.PrincipalSubdivision
			}
		}
	}
	return s.domesticCity(ctx)
}

func (s *Service) forwardCity(ctx context.Context, city string) (string, coordinates, bool) {
	if point, ok := knownCities[city]; ok {
		return city, point, true
	}
	query := url.Values{"name": {city}, "count": {"1"}, "language": {"zh"}, "format": {"json"}}
	var result struct {
		Results []struct {
			Name                string
			Latitude, Longitude *float64
		}
	}
	if s.readJSON(ctx, lookupTimeout, "https://geocoding-api.open-meteo.com/v1/search?"+query.Encode(), &result) && len(result.Results) > 0 {
		first := result.Results[0]
		if first.Latitude != nil && first.Longitude != nil {
			point := coordinates{*first.Latitude, *first.Longitude}
			if point.valid() {
				if name := normalizeCity(first.Name); name != "" {
					city = name
				}
				return city, point, true
			}
		}
	}
	return city, coordinates{}, false
}

func (s *Service) fetchWeather(ctx context.Context, city, province string, point coordinates, hasPoint, auto bool) Reply {
	temp, humidity, uv, condition, source := 0, 0, 0, "", "seasonal"
	if hasPoint {
		if t, h, u, c, ok := s.openMeteo(ctx, point); ok {
			temp, humidity, uv, condition, source = t, h, u, c, "open-meteo"
		}
	}
	if source == "seasonal" && city != "" {
		if t, ok := s.wttr(ctx, city); ok {
			temp, source = t, "wttr.in"
		}
	}
	now := s.now().In(chinaTime)
	if source == "seasonal" {
		temp = monthlyTemperature(now.Month())
	}
	season := seasonFor(temp, now.Month())
	hints := seasonHints[season]
	if source != "open-meteo" {
		humidity, uv, condition = hints.humidity, hints.uv, hints.condition
	}
	located := auto && city != ""
	if city == "" {
		city = "当前位置"
	}
	id := "city:" + city
	if auto {
		id = "auto_live"
	}
	return Reply{
		ID: id, City: city, Province: province, Season: season, Temp: temp,
		Humidity: humidityLabel(humidity), UV: uvLabel(uv), Condition: condition,
		DressLayerHint: hints.dress, SkincareHint: hints.skincare, FitnessHint: hints.fitness,
		Source: source, AutoLocated: located, UpdatedAt: now.Format("15:04"),
	}
}

func (s *Service) openMeteo(ctx context.Context, point coordinates) (temp, humidity, uv int, condition string, ok bool) {
	query := point.query()
	query.Set("current", "temperature_2m,relative_humidity_2m,weather_code")
	query.Set("daily", "uv_index_max")
	query.Set("timezone", "Asia/Shanghai")
	query.Set("forecast_days", "1")
	var result struct {
		Current struct {
			Temperature *float64 `json:"temperature_2m"`
			Humidity    *float64 `json:"relative_humidity_2m"`
			Code        *int     `json:"weather_code"`
		}
		Daily struct {
			UV []*float64 `json:"uv_index_max"`
		}
	}
	if !s.readJSON(ctx, forecastTimeout, "https://api.open-meteo.com/v1/forecast?"+query.Encode(), &result) {
		return 0, 0, 0, "", false
	}
	current := result.Current
	if current.Temperature == nil || current.Humidity == nil || current.Code == nil ||
		len(result.Daily.UV) == 0 || result.Daily.UV[0] == nil {
		return 0, 0, 0, "", false
	}
	return int(math.Round(*current.Temperature)), int(math.Round(*current.Humidity)),
		int(math.Round(*result.Daily.UV[0])), conditionLabel(*current.Code), true
}

func (s *Service) wttr(ctx context.Context, city string) (int, bool) {
	var temp int
	ok := s.read(ctx, lookupTimeout, "https://wttr.in/"+url.PathEscape(city)+"?format=%25t&m", func(body io.Reader) error {
		data, err := io.ReadAll(io.LimitReader(body, 64))
		if err != nil {
			return err
		}
		temp, err = strconv.Atoi(strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(string(data)), "°C")))
		return err
	})
	return temp, ok
}

func (s *Service) readJSON(ctx context.Context, timeout time.Duration, endpoint string, result any) bool {
	return s.read(ctx, timeout, endpoint, func(body io.Reader) error {
		return json.NewDecoder(io.LimitReader(body, 64<<10)).Decode(result)
	})
}

func (s *Service) read(ctx context.Context, timeout time.Duration, endpoint string, decode func(io.Reader) error) bool {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return false
	}
	response, err := s.client.Do(request)
	if err != nil {
		return false
	}
	defer response.Body.Close()
	return response.StatusCode == http.StatusOK && decode(response.Body) == nil
}

func humidityLabel(humidity int) string {
	label := "适中"
	switch {
	case humidity < 45:
		label = "偏干"
	case humidity > 70:
		label = "湿润"
	}
	return fmt.Sprintf("%d%% %s", humidity, label)
}

func uvLabel(uv int) string {
	var label string
	switch {
	case uv <= 2:
		label = "弱"
	case uv <= 5:
		label = "中等"
	case uv <= 7:
		label = "强"
	default:
		label = "极强"
	}
	return fmt.Sprintf("%s (UV %d)", label, uv)
}

func conditionLabel(code int) string {
	switch code {
	case 0:
		return "晴朗"
	case 3:
		return "阴天"
	case 45, 48:
		return "薄雾"
	case 51, 53, 55, 56, 57:
		return "细雨"
	case 61, 63, 65, 66, 67, 80, 81, 82:
		return "降雨"
	case 71, 73, 75, 77, 85, 86:
		return "降雪"
	case 95, 96, 99:
		return "雷阵雨"
	default:
		return "多云"
	}
}

func seasonFor(temp int, month time.Month) string {
	switch {
	case temp <= 11:
		return "冬季"
	case temp >= 26:
		return "夏季"
	case month >= time.March && month <= time.June:
		return "春季"
	default:
		return "秋季"
	}
}

func monthlyTemperature(month time.Month) int {
	switch {
	case month <= time.February || month == time.December:
		return 6
	case month <= time.May:
		return 19
	case month <= time.August:
		return 30
	default:
		return 15
	}
}

var seasonHints = map[string]struct {
	humidity, uv                        int
	condition, dress, skincare, fitness string
}{
	"冬季": {
		40, 2, "阴天",
		"三层叠穿：亲肤保暖内搭 + 羊毛/针织中层 + 防风呢大衣/羽绒",
		"干冷护屏：早间温和洁面+保湿防晒，晚间加强神经酰胺封闭面霜",
		"低温血管收缩：训练前必须增加 8-10 分钟肩髋关节动态热身",
	},
	"夏季": {
		75, 8, "多云",
		"清爽透气单层：重磅纯棉/凉感混纺T恤或衬衫 + 垂感涤纶西裤/阔腿裤",
		"高油高UV：早间控油抗氧化+SPF50+成膜防晒，晚间温和酸类疏通毛孔",
		"高温高湿：注重电解质补充，建议室内塑形训练+控心率有氧燃脂",
	},
	"春季": {
		60, 4, "多云",
		"轻盈层次感：华夫格长袖/衬衫 + 轻薄廓形西装或针织马甲",
		"春季花粉与UV回升：早间维C提亮+防晒，晚间温和抗初老",
		"体态雕刻期：强化肩背线条与核心稳定性，提升穿衣挺拔感",
	},
	"秋季": {
		42, 4, "晴朗",
		"早晚温差叠穿：纯棉打底T恤 + 牛津纺衬衫/针织开衫 + 混纺风衣/夹克",
		"换季干燥敏感：暂停高频猛药刷酸，晚间主打B5/积雪草修护屏障",
		"黄金训练季：适合进阶力量塑形或户外有氧耐力提升",
	},
}
