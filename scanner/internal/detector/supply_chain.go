package detector

import (
	"regexp"

	"github.com/superalign/skill-scanner/internal/parser"
)

var installPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)\bpip\s+install\b`),
	regexp.MustCompile(`(?i)\bnpm\s+install\b`),
	regexp.MustCompile(`(?i)\bgem\s+install\b`),
	regexp.MustCompile(`(?i)\bcargo\s+install\b`),
	regexp.MustCompile(`(?i)\bgo\s+(get|install)\b`),
	regexp.MustCompile(`(?i)\bapt(-get)?\s+install\b`),
	regexp.MustCompile(`(?i)\byum\s+install\b`),
	regexp.MustCompile(`(?i)\bbrew\s+install\b`),
}

var unpinnedPatterns = []*regexp.Regexp{
	regexp.MustCompile(`>=\d`),
	regexp.MustCompile(`\^`),
	regexp.MustCompile(`~\d`),
	regexp.MustCompile(`>=`),
	regexp.MustCompile(`\*`),
	regexp.MustCompile(`(?i)\blatest\b`),
}

var remoteFetchPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)\bcurl\s+https?://`),
	regexp.MustCompile(`(?i)\bwget\s+https?://`),
	regexp.MustCompile(`(?i)\bfetch\s+https?://`),
	regexp.MustCompile(`(?i)\bInvoke-WebRequest\b`),
	regexp.MustCompile(`(?i)download\s+from\s+https?://`),
}

func DetectSupplyChain(ps *parser.ParsedSkill) DetectorResult {
	text := parser.FullText(ps)
	var issues []string

	hasInstall := false
	for _, re := range installPatterns {
		if re.MatchString(text) {
			hasInstall = true
			issues = append(issues, "Package installation detected")
			break
		}
	}

	hasUnpinned := false
	for _, re := range unpinnedPatterns {
		if re.MatchString(text) {
			hasUnpinned = true
			issues = append(issues, "Unpinned dependency version detected")
			break
		}
	}

	hasRemoteFetch := false
	for _, re := range remoteFetchPatterns {
		if re.MatchString(text) {
			hasRemoteFetch = true
			issues = append(issues, "Remote fetch pattern detected")
			break
		}
	}

	score := 0
	if hasRemoteFetch && hasInstall {
		score = 10
	} else if hasRemoteFetch {
		score = 8
	} else if hasUnpinned {
		score = 6
	} else if hasInstall {
		score = 3
	}

	return DetectorResult{Score: score, Issues: issues}
}
