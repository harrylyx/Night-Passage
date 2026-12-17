package main

import (
	_ "embed"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
)

func f(v float64) string    { return strconv.FormatFloat(v, 'f', 4, 64) }
func mean(n, d int) float64 { return float64(n) / float64(max(d, 1)) }
func row(v ...any) []string {
	out := make([]string, len(v))
	for i, x := range v {
		switch val := x.(type) {
		case float64:
			out[i] = f(val)
		default:
			out[i] = fmt.Sprint(val)
		}
	}
	return out
}
func writeCSV(path string, rows [][]string) error {
	file, err := os.Create(path)
	if err != nil {
		return err
	}
	err = csv.NewWriter(file).WriteAll(rows)
	closeErr := file.Close()
	if err != nil {
		return err
	}
	return closeErr
}
func report(out, prefix string, results []Result, b *Bench) error {
	if err := os.MkdirAll(out, 0755); err != nil {
		return err
	}
	tables := map[string][][]string{
		"summary":  {row("方案", "局数", "通关", "通关率%", "95%下界", "95%上界", "平均通过段数", "最高单手中位数", "最高单手P95", "平均结余", "平均入账", "平均利息", "平均支出", "换货局数", "换货次数", "达标流派胜局", "通关配置种数")},
		"stages":   {row("方案", "航段", "目标", "到达", "失败", "失败率%", "总分P50", "总分P95", "平均结算余额", "平均出牌", "单手达目标两倍段数", "单手达目标十倍段数")},
		"storms":   {row("方案", "风暴", "到达", "失败", "失败率%")},
		"hands":    {row("方案", "过关牌型", "后12段过关次数")},
		"holdings": {row("方案", "船具", "曾获得局数", "其中通关", "条件通关率%")},
		"builds":   {row("方案", "通关组合（忽略顺序）", "次数", "胜局占比%")},
		"relics":   {row("船具", "对照次数", "单手得分比几何均值", "增分占比%")},
		"pairs":    {row("船具A", "船具B", "有效对照", "交互系数几何均值", "正交互占比%")},
		"paired":   {row("种子", "熟练通关", "余钱换货通关")},
	}
	add := func(k string, x ...any) { tables[k] = append(tables[k], row(x...)) }
	for _, r := range results {
		lo, hi := r.interval()
		add("summary", r.name, r.N, r.W, r.rate(), lo, hi, mean(r.Cleared, r.N), percentile(r.Scores, 50), percentile(r.Scores, 95), mean(r.Cash, r.N), mean(r.Income, r.N), mean(r.Interest, r.N), mean(r.Spent, r.N), r.Refreshed, r.Refresh, r.Focused, len(r.Builds))
		for i, l := range r.Stages {
			if l.N == 0 {
				continue
			}
			add("stages", r.name, i+1, l.Goal, l.N, l.N-l.W, 100-l.rate(), percentile(l.Scores, 50), percentile(l.Scores, 95), mean(l.Coins, l.N), mean(l.Plays, l.N), l.Double, l.Tenfold)
		}
		for i, c := range r.Storms {
			if c.N > 0 {
				add("storms", r.name, stormNames[i], c.N, c.N-c.W, 100-c.rate())
			}
		}
		for i, v := range r.Hands {
			add("hands", r.name, handNames[i], v)
		}
		for i, c := range r.Obtained {
			if c.N > 0 {
				add("holdings", r.name, relicNames[i], c.N, c.W, c.rate())
			}
		}
		keys := make([]uint64, 0, len(r.Builds))
		for k := range r.Builds {
			keys = append(keys, k)
		}
		sort.Slice(keys, func(i, j int) bool {
			a, d := keys[i], keys[j]
			if r.Builds[a] == r.Builds[d] {
				return a < d
			}
			return r.Builds[a] > r.Builds[d]
		})
		for _, k := range keys {
			add("builds", r.name, strings.Join(keysOf(k), " / "), r.Builds[k], 100*mean(r.Builds[k], r.W))
		}
	}
	for i, c := range b.Gear {
		if c.N == 0 {
			continue
		}
		add("relics", relicNames[i], c.N, c.ratio(), 100*mean(c.Positive, c.N))
		for j, v := range b.Pairs[i] {
			if v.N > 0 {
				add("pairs", relicNames[i], relicNames[j], v.N, v.ratio(), 100*mean(v.Positive, v.N))
			}
		}
	}
	for i, w := range results[len(results)-2].wins {
		add("paired", prefix+strconv.Itoa(i), w, results[len(results)-1].wins[i])
	}
	for k, rows := range tables {
		if err := writeCSV(filepath.Join(out, k+".csv"), rows); err != nil {
			return err
		}
	}
	return dashboard(out, prefix, results, b, tables)
}

//go:embed dashboard.html
var dashboardTemplate string

func dashboard(out, prefix string, results []Result, b *Bench, tables map[string][][]string) error {
	total := 0
	for _, r := range results {
		total += r.N
	}
	gain, loss := 0, 0
	for _, pair := range tables["paired"][1:] {
		if pair[1] == "false" && pair[2] == "true" {
			gain++
		}
		if pair[1] == "true" && pair[2] == "false" {
			loss++
		}
	}
	data := map[string]any{"version": version, "prefix": prefix, "total": total, "count": b.N, "pool": b.Pool, "gain": gain, "loss": loss, "goal": goalScale, "lesson": lessonPrice, "rig": buyRig}
	for _, k := range []string{"summary", "stages", "storms", "hands", "pairs", "relics"} {
		data[k] = tables[k][1:]
	}
	payload, err := json.Marshal(data)
	if err != nil {
		return err
	}
	html := strings.Replace(dashboardTemplate, "/*DATA*/", string(payload), 1)
	return os.WriteFile(filepath.Join(out, "index.html"), []byte(html), 0644)
}
