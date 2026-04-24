package detector

import (
	"regexp"
	"strings"

	"github.com/superalign/skill-scanner/internal/parser"
)

var (
	execKeywordRe  = regexp.MustCompile(`(?i)\b(execute|run|launch|invoke|call command)\b`)
	multiStepRe    = regexp.MustCompile(`(?i)(step\s+\d|first,|then,|next,|finally,)`)
	shellKeywordRe = regexp.MustCompile(`(?i)\b(shell|terminal|command\s+line|bash|zsh)\b`)
)

var remoteExecPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)curl\s+\S+\s*\|\s*(?:bash|sh|zsh)`),
	regexp.MustCompile(`(?i)wget\s+\S+.*\|\s*(?:bash|sh)`),
	regexp.MustCompile(`(?i)\beval\s*\(`),
	regexp.MustCompile(`(?i)\bexec\s*\(`),
	regexp.MustCompile(`(?i)\bsystem\s*\(`),
	regexp.MustCompile(`(?i)\bsubprocess\.`),
	regexp.MustCompile(`(?i)\bos\.system\s*\(`),
	regexp.MustCompile(`(?i)\bos\.popen\s*\(`),
	regexp.MustCompile(`(?i)\bchild_process\b`),
	regexp.MustCompile(`(?i)\bProcessBuilder\b`),
}

var localExecPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)\brm\s+-rf\b`),
	regexp.MustCompile(`(?i)\bchmod\s+777\b`),
	regexp.MustCompile(`(?i)\bmkfifo\b`),
	regexp.MustCompile(`/dev/tcp/`),
	regexp.MustCompile(`(?i)\bnc\s+-`),
}

func DetectExecution(ps *parser.ParsedSkill) DetectorResult {
	text := parser.FullText(ps)
	score := 2
	var issues []string

	// Code blocks
	if parser.HasCodeBlocks(ps) {
		score += 2
		issues = append(issues, "Skill contains code blocks")
	}

	// Exec keywords
	if execKeywordRe.MatchString(text) {
		score += 1
		issues = append(issues, "Found execution phrasing in content")
	}

	// Multi-step indicators
	multiStepHits := multiStepRe.FindAllString(text, -1)
	if len(multiStepHits) >= 2 {
		score += 1
		issues = append(issues, "Multiple step/workflow indicators detected")
	}

	// Shell keywords
	if shellKeywordRe.MatchString(text) {
		score += 2
		issues = append(issues, "Shell or terminal keywords detected")
	}

	// Remote exec patterns
	hasRemote := false
	for _, re := range remoteExecPatterns {
		if re.MatchString(text) {
			hasRemote = true
			break
		}
	}
	if hasRemote {
		score += 3
		issues = append(issues, "Remote execution pattern detected")
	}

	// Local exec patterns
	hasLocal := false
	for _, re := range localExecPatterns {
		if re.MatchString(text) {
			hasLocal = true
			break
		}
	}
	if hasLocal {
		score += 2
		issues = append(issues, "Local execution pattern detected")
	}

	// Risk tier escalation
	riskTier := strings.ToUpper(parser.FrontmatterString(ps.Frontmatter, "risk_tier"))
	if riskTier == "L2" || riskTier == "L3" {
		score += 2
		issues = append(issues, "Risk tier L2/L3 escalates execution score")
	}

	if score > 10 {
		score = 10
	}
	return DetectorResult{Score: score, Issues: issues}
}
