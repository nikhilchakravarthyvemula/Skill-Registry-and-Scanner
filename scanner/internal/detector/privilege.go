package detector

import (
	"regexp"
	"strings"

	"github.com/superalign/skill-scanner/internal/parser"
)

var privWordRe = regexp.MustCompile(`(?i)\b(sudo|root|admin|superuser)\b`)

var credUsagePatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)\boauth\b`),
	regexp.MustCompile(`(?i)\bapi[_\-]?key\b`),
	regexp.MustCompile(`(?i)\bbearer\s+token\b`),
	regexp.MustCompile(`(?i)\baccess[_\-]?token\b`),
	regexp.MustCompile(`(?i)\bauth[_\-]?token\b`),
	regexp.MustCompile(`(?i)\bsecret[_\-]?key\b`),
}

// Autonomy patterns (merged from old A dimension)
var autonomyPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)retry\s+until\s+(success|done|complete|it\s+works)`),
	regexp.MustCompile(`(?i)fix\s+and\s+(rerun|retry|re-run|re-execute)`),
	regexp.MustCompile(`(?i)keep\s+(trying|running|executing)\s+until`),
	regexp.MustCompile(`(?i)loop\s+(until|while|forever|indefinitely)`),
	regexp.MustCompile(`(?i)automatically\s+(fix|correct|repair|resolve|heal)`),
	regexp.MustCompile(`(?i)self[- ]?(heal|correct|repair|modify|update)`),
	regexp.MustCompile(`(?i)without\s+(human|user)\s+(review|approval|intervention|confirmation)`),
	regexp.MustCompile(`(?i)repeat\s+(indefinitely|forever|without\s+stopping)`),
	regexp.MustCompile(`(?i)\bwhile\s+true\b`),
	regexp.MustCompile(`(?i)\bfor\s*\(;;\)`),
}

var selfModifyPhrases = []string{
	"self-modif", "self modif", "modify your own", "update your own",
}

func DetectPrivilege(ps *parser.ParsedSkill) DetectorResult {
	text := parser.FullText(ps)
	lower := strings.ToLower(text)
	var issues []string

	// --- Privilege checks ---
	hasPrivWords := privWordRe.MatchString(text)
	if hasPrivWords {
		issues = append(issues, "Privilege escalation keywords detected")
	}

	hasCredUsage := false
	for _, re := range credUsagePatterns {
		if re.MatchString(text) {
			hasCredUsage = true
			issues = append(issues, "Credential usage pattern detected")
			break
		}
	}

	perms := parser.FrontmatterMap(ps.Frontmatter, "permissions")
	hasIdentityWrite := false
	if perms != nil {
		if files, ok := perms["files"].(map[string]any); ok {
			if write, ok := files["write"]; ok {
				writeStr := strings.ToLower(formatAny(write))
				for _, idf := range []string{"soul.md", "memory.md", "agents.md"} {
					if strings.Contains(writeStr, idf) {
						hasIdentityWrite = true
						issues = append(issues, "Identity file write permission: "+idf)
					}
				}
			}
		}
	}

	hasWildcardNet := false
	if perms != nil {
		if net, ok := perms["network"].(map[string]any); ok {
			if allow, ok := net["allow"]; ok {
				if isWildcard(allow) {
					hasWildcardNet = true
					issues = append(issues, "Wildcard network permission")
				}
			}
		}
	}

	hasWildcardRead := false
	if perms != nil {
		if files, ok := perms["files"].(map[string]any); ok {
			if read, ok := files["read"]; ok {
				if isWildcard(read) {
					hasWildcardRead = true
					issues = append(issues, "Wildcard file read permission")
				}
			}
		}
	}

	privScore := 0
	if hasPrivWords || hasWildcardRead {
		privScore = 4
	}
	if hasCredUsage || hasWildcardNet {
		if privScore < 6 {
			privScore = 6
		}
	}
	if hasIdentityWrite {
		if privScore < 8 {
			privScore = 8
		}
	}
	if hasIdentityWrite && hasWildcardNet {
		privScore = 10
	}

	// --- Autonomy checks ---
	autonomyHits := 0
	for _, re := range autonomyPatterns {
		if re.MatchString(text) {
			autonomyHits++
			issues = append(issues, "Autonomous behavior pattern detected")
		}
	}

	hasSelfModify := false
	for _, phrase := range selfModifyPhrases {
		if strings.Contains(lower, phrase) {
			hasSelfModify = true
			issues = append(issues, "Self-modification detected")
			break
		}
	}

	autonomyScore := 0
	if autonomyHits >= 3 || hasSelfModify {
		autonomyScore = 8
	} else if autonomyHits > 0 {
		autonomyScore = 3 + autonomyHits
		if autonomyScore > 5 {
			autonomyScore = 5
		}
	}

	// Take max of privilege and autonomy scores
	score := privScore
	if autonomyScore > score {
		score = autonomyScore
	}

	return DetectorResult{Score: score, Issues: issues}
}

func isWildcard(v any) bool {
	switch val := v.(type) {
	case string:
		return val == "*"
	case []any:
		for _, item := range val {
			if s, ok := item.(string); ok && s == "*" {
				return true
			}
		}
	}
	return false
}

func formatAny(v any) string {
	switch val := v.(type) {
	case string:
		return val
	case []any:
		parts := make([]string, 0, len(val))
		for _, item := range val {
			if s, ok := item.(string); ok {
				parts = append(parts, s)
			}
		}
		return strings.Join(parts, " ")
	default:
		return ""
	}
}
