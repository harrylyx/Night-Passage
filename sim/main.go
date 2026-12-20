// Command sim runs deterministic, paired campaign experiments without a browser.
package main

import (
	"flag"
	"fmt"
	"math"
	"os"
	"runtime"
	"strings"
	"time"
)

var goalScale = 1.0
var lessonPrice = 3
var buyRig = true

func scenarios() []Scenario {
	var batch []Scenario
	for i, k := range policyNames {
		batch = append(batch, Scenario{"玩家 · " + k, i, -1, 0, 0, false})
	}
	for i, k := range styleNames {
		batch = append(batch, Scenario{"流派 · " + k, builder, i, 0, 0, false})
	}
	for i, k := range shipNames {
		batch = append(batch, Scenario{"船只 · " + k, skilled, -1, i, 0, false})
	}
	for _, i := range []int{3, 1, 2} {
		batch = append(batch, Scenario{"难度 · " + modeNames[i], skilled, -1, 0, i, false})
	}
	batch = append(batch, Scenario{"经济 · 不换货", skilled, -1, 0, 0, false})
	batch = append(batch, Scenario{"经济 · 余钱换货", skilled, -1, 0, 0, true})
	return batch
}
func main() {
	study := flag.Bool("study", false, "paired late-game pacing study (writes pacing.csv and pacing-stages.csv)")
	n := flag.Int("n", 10000, "seeds per style, ship or difficulty (2x for players, 10x per economy arm)")
	combos := flag.Int("combos", 1000000, "five-item samples (0 disables)")
	prefix := flag.String("prefix", "SEA", "common seed prefix, e.g. SEA")
	out := flag.String("out", "report", "output directory")
	workers := flag.Int("workers", min(8, runtime.GOMAXPROCS(0)), "parallel simulations")
	flag.Float64Var(&goalScale, "goal", 1, "scale all goals for a what-if run")
	flag.IntVar(&lessonPrice, "lesson", 3, "shelf price of a hand upgrade")
	flag.BoolVar(&buyRig, "rig", true, "buy ship upgrades when 8 coins remain")
	flag.Parse()
	*prefix = strings.ToUpper(*prefix)
	if math.IsNaN(goalScale) || goalScale < .1 || goalScale > 10 || lessonPrice < 1 || lessonPrice > 100 || *n < 1 || *n > 1000000 || *combos < 0 || *workers < 1 || *workers > 256 || len(*prefix)+len(fmt.Sprint(10*(*n)-1)) > 12 || strings.Trim(*prefix, "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") != "" {
		fmt.Fprintln(os.Stderr, "invalid sample size, seed prefix, or worker count")
		os.Exit(2)
	}
	if *study {
		if goalScale != 1 || lessonPrice != 3 || !buyRig {
			fmt.Fprintln(os.Stderr, "study requires default goal, lesson and rig settings")
			os.Exit(2)
		}
		if err := studyPacing(*out, *prefix, *n, *workers); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	began := time.Now()
	var results []Result
	for _, s := range scenarios() {
		size := *n
		if strings.HasPrefix(s.name, "经济") {
			size *= 10
		} else if strings.HasPrefix(s.name, "玩家") {
			size *= 2
		}
		r := run(s, size, *workers, *prefix)
		results = append(results, r)
		fmt.Printf("%s  %d/%d  %.2f%%\n", s.name, r.W, r.N, r.rate())
	}
	b := combinations(*prefix, *combos)
	if err := report(*out, *prefix, results, b); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Printf("%d combos · %s · %v\n", b.N, *out, time.Since(began).Round(time.Millisecond))
}
