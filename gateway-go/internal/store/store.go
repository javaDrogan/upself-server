package store

import (
	"bufio"
	"fmt"
	"io"
	"net"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Store struct {
	Addr, Password string
	mu             sync.RWMutex
	counts         map[string]int
	retry          time.Time
}

func command(conn net.Conn, reader *bufio.Reader, args ...string) (string, bool) {
	var request strings.Builder
	fmt.Fprintf(&request, "*%d\r\n", len(args))
	for _, arg := range args {
		fmt.Fprintf(&request, "$%d\r\n%s\r\n", len(arg), arg)
	}
	if _, err := io.WriteString(conn, request.String()); err != nil {
		return "", false
	}
	line, err := reader.ReadString('\n')
	if err != nil || len(line) < 3 {
		return "", false
	}
	value := strings.TrimSpace(line[1:])
	switch line[0] {
	case '+', ':':
		return value, true
	case '$':
		size, err := strconv.Atoi(value)
		if err != nil || size > 16384 || size < -1 {
			return "", false
		}
		if size == -1 {
			return "", true
		}
		data := make([]byte, size+2)
		_, err = io.ReadFull(reader, data)
		return string(data[:size]), err == nil
	}
	return "", false
}
func (cache *Store) Run(args ...string) (string, bool) {
	cache.mu.RLock()
	skip := time.Now().Before(cache.retry)
	cache.mu.RUnlock()
	if skip || cache.Addr == "" {
		return "", false
	}
	conn, err := net.DialTimeout("tcp", cache.Addr, 150*time.Millisecond)
	if err != nil {
		cache.mu.Lock()
		cache.retry = time.Now().Add(time.Second)
		cache.mu.Unlock()
		return "", false
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(250 * time.Millisecond))
	reader := bufio.NewReader(conn)
	if cache.Password != "" {
		if _, ok := command(conn, reader, "AUTH", cache.Password); !ok {
			return "", false
		}
	}
	return command(conn, reader, args...)
}

const increment = `local count=redis.call('INCR',KEYS[1]);local streak=tonumber(redis.call('HGET',KEYS[2],'streak') or 0);local last=tonumber(redis.call('HGET',KEYS[2],'day') or 0);local day=tonumber(ARGV[1]);if ARGV[2]=='checkin' and day~=last then if last==day-1 then streak=streak+1 else streak=1 end;redis.call('HSET',KEYS[2],'day',day,'streak',streak) end;return count..','..streak`

func (cache *Store) Action(target, action, user string) (int, int) {
	key := "upself:action:" + action + ":" + target
	person := "upself:user:" + user
	day := int((time.Now().Unix() + 28800) / 86400)
	if value, ok := cache.Run("EVAL", increment, "2", key, person, strconv.Itoa(day), action); ok {
		var count, streak int
		if _, err := fmt.Sscanf(value, "%d,%d", &count, &streak); err == nil {
			return count, streak
		}
	}
	cache.mu.Lock()
	defer cache.mu.Unlock()
	if cache.counts == nil {
		cache.counts = map[string]int{}
	}
	cache.counts[key]++
	last := cache.counts[person+":day"]
	if action == "checkin" && last != day {
		if last != day-1 {
			cache.counts[person] = 0
		}
		cache.counts[person]++
		cache.counts[person+":day"] = day
	}
	return cache.counts[key], cache.counts[person]
}
