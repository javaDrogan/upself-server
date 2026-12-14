package feed

import (
	"crypto/sha256"
	_ "embed"
	"encoding/json"
	"fmt"
	"net/url"
	"slices"
	"sort"
	"strings"
	"sync"
)

//go:embed seed.json
var seed []byte
var categories = []string{"全部分类", "穿搭", "护肤", "健身", "饮食", "学外语", "提高认知", "副业", "工作技能", "兴趣", "情感学习"}

type Creator struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Platform string `json:"platform"`
	Code     string `json:"platCode"`
	Domain   string `json:"domain"`
	Avatar   string `json:"avatar"`
	Trusted  bool   `json:"trusted"`
	Desc     string `json:"desc"`
}
type Video struct {
	ID         string   `json:"vid"`
	Creator    string   `json:"creatorId"`
	Title      string   `json:"title"`
	Minutes    int      `json:"sortMin"`
	Ago        string   `json:"ago"`
	Duration   string   `json:"duration"`
	Views      string   `json:"views"`
	Target     string   `json:"targetChannel"`
	Highlights []string `json:"highlights"`
}
type Store struct {
	mu       sync.RWMutex
	Creators []Creator
	Videos   []Video
}

func New() *Store {
	store := new(Store)
	if err := json.Unmarshal(seed, store); err != nil {
		panic(err)
	}
	return store
}
func (store *Store) Recommend(domain, id string, limit int) map[string]any {
	store.mu.RLock()
	defer store.mu.RUnlock()
	creators := []Creator{}
	videos := []Video{}
	selected := map[string]bool{}
	for _, creator := range store.Creators {
		if creator.Trusted && (domain == "" || domain == categories[0] || domain == creator.Domain) {
			creators = append(creators, creator)
			selected[creator.ID] = true
		}
	}
	for _, video := range store.Videos {
		if selected[video.Creator] && (id == "" || id == "ALL" || id == video.Creator) {
			videos = append(videos, video)
		}
	}
	sort.SliceStable(videos, func(left, right int) bool { return videos[left].Minutes < videos[right].Minutes })
	if limit < 1 || limit > 5 {
		limit = 5
	}
	return map[string]any{"categories": categories, "subscribedCreators": creators, "videos": videos[:min(limit, len(videos))]}
}

type Import struct{ URL, Name, Domain string }

func (store *Store) Parse(input Import) map[string]any {
	parsed, err := url.Parse(strings.TrimSpace(input.URL))
	if err != nil || (parsed.Scheme != "https" && parsed.Scheme != "http") || !slices.Contains(categories[1:], input.Domain) {
		return nil
	}
	host := strings.ToLower(parsed.Hostname())
	platform, code := "", ""
	for suffix, meta := range map[string][2]string{"bilibili.com": {"B站", "bilibili"}, "b23.tv": {"B站", "bilibili"}, "douyin.com": {"抖音", "douyin"}, "xiaohongshu.com": {"小红书", "xhs"}, "xhslink.com": {"小红书", "xhs"}} {
		if host == suffix || strings.HasSuffix(host, "."+suffix) {
			platform, code = meta[0], meta[1]
		}
	}
	if code == "" {
		return nil
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		name = platform + "新博主"
	}
	if len([]rune(name)) > 64 || strings.ContainsAny(name, "<>\"'`&") {
		return nil
	}
	id := fmt.Sprintf("c_%x", sha256.Sum256([]byte(host+strings.TrimRight(parsed.Path, "/")+"?"+parsed.Query().Get("id"))))[:18]
	creator := Creator{id, name, platform, code, input.Domain, string([]rune(name)[:1]), true, "链接导入 · 示例视频"}
	target := []string{"outfit", "skincare", "fitness", "diet", "lang", "cognition", "sidehustle", "workskill", "hobby", "emotion"}[slices.Index(categories, input.Domain)-1]
	videos := make([]Video, 5)
	var group sync.WaitGroup
	for index := range videos {
		group.Add(1)
		go func() {
			defer group.Done()
			videos[index] = Video{fmt.Sprintf("%s_%d", id, index), id, fmt.Sprintf("%s · %s示例 %d", name, input.Domain, index+1), index * 60, fmt.Sprintf("%d小时前", index), "05:00", "—", target, []string{"00:00 导读", "02:00 实践"}}
		}()
	}
	group.Wait()
	store.mu.Lock()
	defer store.mu.Unlock()
	store.Creators = slices.DeleteFunc(store.Creators, func(item Creator) bool { return item.ID == id })
	store.Videos = slices.DeleteFunc(store.Videos, func(item Video) bool { return item.Creator == id })
	store.Creators = append(store.Creators, creator)
	store.Videos = append(store.Videos, videos...)
	return map[string]any{"creator": creator, "videos": videos}
}
