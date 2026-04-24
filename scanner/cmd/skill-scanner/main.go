package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/superalign/skill-scanner/internal/model"
	"github.com/superalign/skill-scanner/internal/scanner"
)

const version = "5.0.0"

func main() {
	jsonOut := flag.Bool("json", false, "Output raw JSON (default: human-readable)")
	showVersion := flag.Bool("version", false, "Print version and exit")
	flag.Usage = func() {
		fmt.Fprintf(os.Stderr, "Usage: skill-scanner [flags] <file.md|directory> [...]\n\n")
		fmt.Fprintf(os.Stderr, "Scan AI skill files for risk.\n\n")
		fmt.Fprintf(os.Stderr, "Examples:\n")
		fmt.Fprintf(os.Stderr, "  skill-scanner skill.md\n")
		fmt.Fprintf(os.Stderr, "  skill-scanner skills/\n")
		fmt.Fprintf(os.Stderr, "  skill-scanner -json skill.md\n")
		fmt.Fprintf(os.Stderr, "  skill-scanner skill1.md skill2.md skills/\n\n")
		fmt.Fprintf(os.Stderr, "Flags:\n")
		flag.PrintDefaults()
	}
	flag.Parse()

	if *showVersion {
		fmt.Printf("skill-scanner v%s\n", version)
		return
	}

	args := flag.Args()
	if len(args) == 0 {
		flag.Usage()
		os.Exit(1)
	}

	// Collect all .md files from args
	var files []string
	for _, arg := range args {
		info, err := os.Stat(arg)
		if err != nil {
			fmt.Fprintf(os.Stderr, "error: %s: %v\n", arg, err)
			os.Exit(1)
		}
		if info.IsDir() {
			found, err := collectMDFiles(arg)
			if err != nil {
				fmt.Fprintf(os.Stderr, "error scanning directory %s: %v\n", arg, err)
				os.Exit(1)
			}
			files = append(files, found...)
		} else {
			files = append(files, arg)
		}
	}

	if len(files) == 0 {
		fmt.Fprintln(os.Stderr, "error: no .md files found")
		os.Exit(1)
	}

	reports := make([]*model.SkillReport, 0, len(files))
	hasBlock := false

	for _, f := range files {
		content, err := os.ReadFile(f)
		if err != nil {
			fmt.Fprintf(os.Stderr, "error reading %s: %v\n", f, err)
			os.Exit(1)
		}

		name := strings.TrimSuffix(filepath.Base(f), ".md")
		report := scanner.ScanSkill(string(content), name)
		reports = append(reports, report)

		if report.Action == model.ActionBlock {
			hasBlock = true
		}
	}

	if *jsonOut {
		printJSON(reports)
	} else {
		printHuman(files, reports)
	}

	// Exit 2 if any skill was BLOCK
	if hasBlock {
		os.Exit(2)
	}
}

func collectMDFiles(dir string) ([]string, error) {
	var files []string
	err := filepath.Walk(dir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if !info.IsDir() && strings.HasSuffix(info.Name(), ".md") {
			files = append(files, path)
		}
		return nil
	})
	return files, err
}

func printJSON(reports []*model.SkillReport) {
	if len(reports) == 1 {
		out, _ := json.MarshalIndent(reports[0], "", "  ")
		fmt.Println(string(out))
	} else {
		out, _ := json.MarshalIndent(reports, "", "  ")
		fmt.Println(string(out))
	}
}

var riskColors = map[string]string{
	model.RiskMinimal:  "\033[32m", // green
	model.RiskLow:      "\033[32m",
	model.RiskModerate: "\033[33m", // yellow
	model.RiskHigh:     "\033[33m",
	model.RiskCritical: "\033[31m", // red
}

const reset = "\033[0m"
const bold = "\033[1m"
const dim = "\033[2m"

func printHuman(files []string, reports []*model.SkillReport) {
	dimKeys := []string{"E", "I", "D", "P", "S", "T"}
	dimLabels := map[string]string{
		"E": "Execution", "I": "Intent", "D": "Data",
		"P": "Privilege", "S": "Supply Chain", "T": "Trust",
	}

	for i, report := range reports {
		color := riskColors[report.RiskLevel]
		if color == "" {
			color = reset
		}

		fmt.Printf("\n%s%s━━━ %s%s\n", bold, dim, files[i], reset)
		fmt.Printf("  %s%-8s%s  Score: %.2f/10  Action: %s%s%s\n",
			color, report.RiskLevel, reset,
			report.RiskScore,
			bold, report.Action, reset,
		)

		if len(report.Domains) > 0 {
			domainTags := ""
			for _, d := range report.Domains {
				domainTags += fmt.Sprintf("[%s] ", d)
			}
			fmt.Printf("  %sDomains:%s  %s\n", dim, reset, strings.TrimSpace(domainTags))
		}

		if report.InstantBlockTrigger != nil {
			fmt.Printf("  %s⚡ Instant Block: %s%s\n", "\033[31m", *report.InstantBlockTrigger, reset)
		}
		if report.LethalTrifectaActive {
			fmt.Printf("  %s⚠ Lethal Trifecta active (1.4x multiplier)%s\n", "\033[31m", reset)
		}

		// Dimension bars
		dims := report.Dimensions
		values := map[string]int{
			"E": dims.E, "I": dims.I, "D": dims.D,
			"P": dims.P, "S": dims.S, "T": dims.T,
		}
		fmt.Println()
		for _, k := range dimKeys {
			v := values[k]
			bar := strings.Repeat("█", v) + strings.Repeat("░", 10-v)
			barColor := "\033[32m" // green
			if v >= 4 {
				barColor = "\033[33m" // yellow
			}
			if v >= 7 {
				barColor = "\033[31m" // red
			}
			label := dimLabels[k]
			fmt.Printf("  %-12s %s%s%s %2d\n", label, barColor, bar, reset, v)
		}

		// Issues grouped by dimension
		if len(report.Issues) > 0 {
			fmt.Println()
			for _, k := range []string{"Execution", "Intent", "Data", "Privilege", "Supply Chain", "Trust", "System"} {
				if issues, ok := report.Issues[k]; ok {
					fmt.Printf("  %s[%s]%s\n", bold, k, reset)
					for _, issue := range issues {
						fmt.Printf("  %s• %s%s\n", dim, issue, reset)
					}
				}
			}
		} else {
			fmt.Println()
			fmt.Printf("  %s✓ No risk issues detected%s\n", "\033[32m", reset)
		}
	}

	// Summary for multiple files
	if len(reports) > 1 {
		fmt.Printf("\n%s━━━ Summary%s\n", bold, reset)
		counts := map[string]int{}
		for _, r := range reports {
			counts[r.RiskLevel]++
		}
		for _, level := range []string{model.RiskCritical, model.RiskHigh, model.RiskModerate, model.RiskLow, model.RiskMinimal} {
			if c := counts[level]; c > 0 {
				color := riskColors[level]
				fmt.Printf("  %s%-10s%s %d\n", color, level, reset, c)
			}
		}
		fmt.Printf("  Total: %d skills\n", len(reports))
	}
	fmt.Println()
}
