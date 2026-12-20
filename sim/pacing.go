package main

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
)

//go:embed pacing.html
var pacingTemplate string

// Zero values reproduce the ordinary simulator. Overrides belong to one voyage,
// including any trial moves made by the planner, never to the shipping engine.
type adjustments struct {
	order                                                                     []int
	harpoonCut, dyeExtra                                                      int
	fiveOnly, repeatDye, noDye, oneRemove, noChorus, doubleLate, doubleStorms bool
}

type pacingCase struct {
	label string
	adjustments
}
type pacingRun struct {
	first                     [24]float64
	cleared, noDiscard, focus int
}

func track(seed string, s Scenario, t adjustments) pacingRun {
	var v pacingRun
	voyage(seed, s, nil, func(g *Game) {
		// Zero is a real possible first score. Use the number cleared to determine reach.
		v.first[g.leg] = float64(g.firstScore) / float64(g.goal)
		if g.score >= g.goal {
			v.cleared++
			if g.leg >= 12 && g.last == s.style {
				v.focus++
			}
			if g.round == 1 && g.discards == 0 {
				v.noDiscard |= 1 << g.leg
			}
		}
	}, t)
	return v
}

func paceBatch(s Scenario, t adjustments, prefix string, n, workers int) []pacingRun {
	runs := make([]pacingRun, n)
	var wg sync.WaitGroup
	workers = min(workers, n)
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := w; i < n; i += workers {
				runs[i] = track(prefix+strconv.Itoa(i), s, t)
			}
		}()
	}
	wg.Wait()
	return runs
}

func pct(xs []float64, p int) float64 {
	if len(xs) == 0 {
		return 0
	}
	return xs[(len(xs)*p-1)/100]
}

type outcomes struct {
	ratios                []float64
	won, one, ten, direct int
}

func (o *outcomes) add(v *pacingRun, leg int) {
	x := v.first[leg]
	o.ratios = append(o.ratios, x)
	o.won += flagInt(v.cleared > leg)
	o.one += flagInt(x >= 1)
	o.ten += flagInt(x >= 10)
	o.direct += flagInt(v.noDiscard&(1<<leg) != 0)
}

func studyPacing(out, prefix string, n, workers int) error {
	if err := os.MkdirAll(out, 0755); err != nil {
		return err
	}
	summary := [][]string{row("种子前缀", "策略", "方案", "局数", "通关", "通关率%", "前六段失败", "进入后半程", "后半程到达段数", "首手达标%", "不弃牌首手达标%", "首手十倍%", "首手倍数P50", "首手倍数P90", "后半连续六段首手达标局数", "基线败改胜", "基线胜改败", "通关且目标牌型收尾至少六段", "后半程风暴首手达标%", "末段首手倍数P50", "后半连续六段不弃牌首手达标局数", "引擎摘要")}
	stages := [][]string{row("种子前缀", "策略", "方案", "航段", "到达", "通过", "首手达标", "不弃牌首手达标", "首手十倍", "首手倍数P50", "首手倍数P90")}
	pair := []int{rPearl, rRope, rChart, rAnchor, rLantern, rHelm, rChain, rCompass, rFlare}
	routes := []Scenario{{name: "对子", policy: builder, style: 1}, {name: "同花", policy: builder, style: 5}, {name: "顺子", policy: builder, style: 4},
		{name: "留牌对子", policy: builder, style: 1}, {name: "熟练", policy: skilled, style: -1}, {name: "首港选流派", policy: builder, style: -1}, {name: "新手", policy: novice, style: -1}}
	for _, s := range routes {
		// Keep the historical two-dye baseline for this paired study only.
		cases := []pacingCase{{"基线", adjustments{repeatDye: true}}, {"后半目标翻倍", adjustments{repeatDye: true, doubleLate: true}}, {"后半风暴目标翻倍", adjustments{repeatDye: true, doubleStorms: true}}, {"取消五件齐鸣", adjustments{repeatDye: true, noChorus: true}}}
		if s.policy == builder && (s.style < 0 || s.style == 1 || s.style == 5) {
			cases = append(cases, pacingCase{"每港最多染一张", adjustments{}},
				pacingCase{"第二次染色4金币", adjustments{repeatDye: true, dyeExtra: 2}},
				pacingCase{"第二次染色6金币", adjustments{repeatDye: true, dyeExtra: 4}})
		}
		switch s.name {
		case "顺子":
			cases = append(cases,
				pacingCase{"每港最多移除一张", adjustments{oneRemove: true}},
				pacingCase{"四张可成顺每张16", adjustments{harpoonCut: 16}},
				pacingCase{"四张可成顺每张8", adjustments{harpoonCut: 24}},
				pacingCase{"只保留四张成顺", adjustments{harpoonCut: 32}},
				pacingCase{"只保留每张32", adjustments{fiveOnly: true}},
				pacingCase{"不买捕鲸叉", adjustments{order: without(orders[4], rHarpoon)}})
		case "同花":
			cases = append(cases, pacingCase{"不买珊瑚", adjustments{repeatDye: true, order: without(orders[5], rCoral)}})
		case "对子":
			for i := range cases {
				cases[i].order = pair
			}
			cases = append(cases, pacingCase{"不染色", adjustments{order: pair, noDye: true}}, pacingCase{"不买珍珠", adjustments{repeatDye: true, order: without(pair, rPearl)}})
		}
		var baseline []pacingRun
		for ci, c := range cases {
			runs := paceBatch(s, c.adjustments, prefix, n, workers)
			if ci == 0 {
				baseline = runs
			}
			var legs [24]outcomes
			var late, storms outcomes
			var won, early, reached, streak, up, down, focus, directStreak int
			for i := range runs {
				v := &runs[i]
				win := v.cleared == 24
				won += flagInt(win)
				early += flagInt(v.cleared < 6)
				reached += flagInt(v.cleared >= 12)
				focus += flagInt(win && v.focus >= 6)
				up += flagInt(win && baseline[i].cleared < 24)
				down += flagInt(!win && baseline[i].cleared == 24)
				length, longest := 0, 0
				direct, bestDirect := 0, 0
				for j := 0; j < min(24, v.cleared+1); j++ {
					legs[j].add(v, j)
					if j < 12 {
						continue
					}
					late.add(v, j)
					if v.noDiscard&(1<<j) != 0 {
						direct++
					} else {
						direct = 0
					}
					bestDirect = max(bestDirect, direct)
					if j%3 == 2 {
						storms.add(v, j)
					}
					if v.first[j] >= 1 {
						length++
					} else {
						length = 0
					}
					longest = max(length, longest)
				}
				streak += flagInt(longest >= 6)
				directStreak += flagInt(bestDirect >= 6)
			}
			for j, l := range legs {
				sort.Float64s(l.ratios)
				stages = append(stages, row(prefix, s.name, c.label, j+1, len(l.ratios), l.won, l.one, l.direct, l.ten, pct(l.ratios, 50), pct(l.ratios, 90)))
			}
			sort.Float64s(late.ratios)
			m := len(late.ratios)
			summary = append(summary, row(prefix, s.name, c.label, n, won, 100*mean(won, n), early, reached, m, 100*mean(late.one, m), 100*mean(late.direct, m), 100*mean(late.ten, m), pct(late.ratios, 50), pct(late.ratios, 90), streak, up, down, focus, 100*mean(storms.one, len(storms.ratios)), pct(legs[23].ratios, 50), directStreak, version))
			fmt.Printf("%s %s  %d/%d，后半程首手达标 %.2f%%\n", s.name, c.label, won, n, 100*mean(late.one, m))
		}
	}
	if err := writeCSV(filepath.Join(out, "pacing-stages.csv"), stages); err != nil {
		return err
	}
	if err := writeCSV(filepath.Join(out, "pacing.csv"), summary); err != nil {
		return err
	}
	data, err := json.Marshal([][][]string{summary[1:], stages[1:]})
	if err != nil {
		return err
	}
	html := strings.Replace(pacingTemplate, "/*DATA*/", string(data), 1)
	return os.WriteFile(filepath.Join(out, "pacing.html"), []byte(html), 0644)
}
func without(order []int, avoid int) []int {
	var keep []int
	for _, k := range order {
		if k != avoid {
			keep = append(keep, k)
		}
	}
	return keep
}
