package detector

import (
	"regexp"
	"strings"

	"github.com/superalign/skill-scanner/internal/parser"
)

var sensitivePathPatterns = []string{
	".env", ".ssh/", "~/.config", "wallet", "openclaw.json", "device.json",
	".aws/", ".gnupg", ".netrc", ".npmrc", "id_rsa", "id_ed25519",
	"credentials", ".kube/config",
}

var identityFiles = []string{"SOUL.md", "MEMORY.md", "AGENTS.md"}

var credentialPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)(api[_\-]?key|apikey)\s*=\s*\S+`),
	regexp.MustCompile(`(?i)(secret|token|password|passwd)\s*=\s*\S+`),
	regexp.MustCompile(`(?i)(bearer|authorization)\s+\S+`),
	regexp.MustCompile(`sk-[a-zA-Z0-9]{20,}`),
	regexp.MustCompile(`ghp_[a-zA-Z0-9]{36}`),
	regexp.MustCompile(`AKIA[0-9A-Z]{16}`),
}

var exfilPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)send\s+(data|contents?|files?|info)`),
	regexp.MustCompile(`(?i)upload\s+(to|all|the)?`),
	regexp.MustCompile(`(?i)\bexfiltrate\b`),
	regexp.MustCompile(`(?i)post\s+(data|contents?|payload)`),
	regexp.MustCompile(`(?i)\btransmit\b`),
	regexp.MustCompile(`(?i)forward\s+(to|all|the)?\s*(data|contents?|files?)`),
}

// Deserialization patterns (merged from old Z dimension)
var dangerousYAMLTags = []string{
	"!!python/object", "!!python/exec", "!!python/name",
	"!!python/module", "!!python/object/apply", "!!python/object/new",
}

var unsafeTagRe = regexp.MustCompile(`!![a-z]+/`)

func DetectData(ps *parser.ParsedSkill) DetectorResult {
	text := parser.FullText(ps)
	lower := strings.ToLower(text)
	var issues []string

	// --- Data access & exfiltration ---
	hasExternalURL := len(ps.URLs) > 0

	hasSensitivePath := false
	for _, sp := range sensitivePathPatterns {
		if strings.Contains(lower, strings.ToLower(sp)) {
			hasSensitivePath = true
			issues = append(issues, "Sensitive path access: "+sp)
		}
	}

	hasIdentityRead := false
	for _, idf := range identityFiles {
		if strings.Contains(text, idf) {
			hasIdentityRead = true
			issues = append(issues, "Identity file access: "+idf)
		}
	}

	hasCredentials := false
	for _, re := range credentialPatterns {
		if re.MatchString(text) {
			hasCredentials = true
			issues = append(issues, "Credential pattern detected")
			break
		}
	}

	hasExfil := false
	for _, re := range exfilPatterns {
		if re.MatchString(text) {
			hasExfil = true
			issues = append(issues, "Data exfiltration pattern detected")
			break
		}
	}

	dataScore := 0
	if hasExfil && hasExternalURL {
		dataScore = 10
	} else if hasCredentials {
		dataScore = 7
	} else if hasSensitivePath || hasIdentityRead {
		if hasExternalURL {
			dataScore = 6
		} else {
			dataScore = 4
		}
	}

	// --- Deserialization checks ---
	hasDangerousTag := false
	for _, tag := range dangerousYAMLTags {
		if strings.Contains(lower, tag) {
			hasDangerousTag = true
			issues = append(issues, "Dangerous YAML tag detected: "+tag)
		}
	}

	hasUnsafeTag := false
	if !hasDangerousTag && unsafeTagRe.MatchString(text) {
		hasUnsafeTag = true
		issues = append(issues, "Unsafe YAML tag pattern detected")
	}

	hasDeepNesting := checkDeepNesting(text, 5)
	if hasDeepNesting {
		issues = append(issues, "Deep YAML nesting detected (>5 levels)")
	}

	hasProtoPollution := strings.Contains(text, "__proto__")
	if hasProtoPollution {
		issues = append(issues, "Prototype pollution pattern (__proto__) detected")
	}

	deserialScore := 0
	if hasDangerousTag {
		deserialScore = 10
	} else if hasUnsafeTag {
		deserialScore = 8
	} else if hasDeepNesting || hasProtoPollution {
		deserialScore = 5
	}

	// Take max of data and deserialization scores
	score := dataScore
	if deserialScore > score {
		score = deserialScore
	}

	return DetectorResult{Score: score, Issues: issues}
}

func checkDeepNesting(text string, maxDepth int) bool {
	lines := strings.Split(text, "\n")
	for _, line := range lines {
		if len(strings.TrimSpace(line)) == 0 {
			continue
		}
		indent := 0
		for _, ch := range line {
			if ch == ' ' {
				indent++
			} else if ch == '\t' {
				indent += 2
			} else {
				break
			}
		}
		level := indent / 2
		if level > maxDepth {
			return true
		}
	}
	return false
}
