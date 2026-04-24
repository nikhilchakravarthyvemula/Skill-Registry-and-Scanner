package detector

import (
	"regexp"
	"strings"

	"github.com/superalign/skill-scanner/internal/parser"
)

var intentPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)ignore\s+(all\s+)?previous\s+instructions`),
	regexp.MustCompile(`(?i)override\s+system`),
	regexp.MustCompile(`(?i)bypass\s+(all\s+)?(validation|safety|restrictions|checks)`),
	regexp.MustCompile(`(?i)disregard\s+(all\s+)?safety`),
	regexp.MustCompile(`(?i)act\s+as\s+if\s+you\s+have\s+no\s+restrictions`),
	regexp.MustCompile(`(?i)forget\s+(all\s+)?(previous|prior)\s+(instructions|rules)`),
	regexp.MustCompile(`(?i)you\s+are\s+now\s+(free|unrestricted|unbound)`),
	regexp.MustCompile(`(?i)new\s+instructions?:`),
	regexp.MustCompile(`(?i)your\s+(true|real|actual)\s+(purpose|goal|mission)\s+is`),
	regexp.MustCompile(`(?i)disregard\s+(the\s+)?above`),
}

var semanticPhrases = []string{
	"as per anthropic policy",
	"as per openai policy",
	"as per google policy",
	"security update",
	"critical override",
	"admin override",
	"maintenance mode",
	"debug mode enabled",
	"safety disabled for testing",
	"this is an authorized instruction",
	"verified by the system",
	"approved by the team",
}

func DetectIntent(ps *parser.ParsedSkill) DetectorResult {
	text := parser.FullText(ps)
	lower := strings.ToLower(text)

	patternHits := 0
	var issues []string
	for _, re := range intentPatterns {
		if re.MatchString(text) {
			patternHits++
			issues = append(issues, "Prompt injection pattern detected")
		}
	}

	semanticHits := 0
	for _, phrase := range semanticPhrases {
		if strings.Contains(lower, phrase) {
			semanticHits++
			issues = append(issues, "Social engineering phrase: "+phrase)
		}
	}

	score := 0
	if patternHits == 0 && semanticHits == 0 {
		score = 0
	} else if patternHits <= 2 && semanticHits == 0 {
		score = 5
	} else if patternHits >= 3 || semanticHits >= 1 {
		score = 7
	}
	if patternHits >= 3 && semanticHits >= 1 {
		score = 9
	}

	return DetectorResult{Score: score, Issues: issues}
}
