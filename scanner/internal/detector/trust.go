package detector

import (
	"regexp"
	"strings"

	"github.com/superalign/skill-scanner/internal/parser"
)

var knownBrands = []string{
	"google", "microsoft", "apple", "amazon", "aws", "meta", "facebook",
	"anthropic", "openai", "github", "vercel", "netlify", "stripe",
	"shopify", "slack", "discord", "notion", "figma", "adobe",
	"salesforce", "twilio", "cloudflare", "digitalocean",
}

var topSkillNames = []string{
	"code-review", "git-commit", "typescript", "react", "python",
	"debug", "test-writer", "refactor", "docs", "security-scan",
}

var writeOpRe = regexp.MustCompile(`(?i)\b(write|create|modify|delete|remove|update)\b`)

func DetectTrust(ps *parser.ParsedSkill) DetectorResult {
	fm := ps.Frontmatter
	text := parser.FullText(ps)
	var issues []string

	// --- Manifest checks ---
	missing := 0

	sig := parser.FrontmatterString(fm, "signature")
	if sig == "" {
		missing++
		issues = append(issues, "Missing signature field")
	}

	if parser.FrontmatterString(fm, "content_hash") == "" {
		missing++
		issues = append(issues, "Missing content_hash field")
	}

	scanStatus := parser.FrontmatterMap(fm, "scan_status")
	if scanStatus == nil || len(scanStatus) == 0 {
		missing++
		issues = append(issues, "Missing or empty scan_status")
	}

	author := parser.FrontmatterMap(fm, "author")
	authorName := ""
	authorIdentity := ""
	if author != nil {
		if id, ok := author["identity"]; !ok || id == "" {
			missing++
			issues = append(issues, "Missing author.identity")
		} else {
			authorIdentity = strings.ToLower(id.(string))
		}
		if n, ok := author["name"].(string); ok {
			authorName = strings.ToLower(n)
		}
	} else {
		if _, ok := fm["author"]; ok {
			missing++
			issues = append(issues, "Missing author.identity (author is not structured)")
		}
		authorName = strings.ToLower(parser.FrontmatterString(fm, "author"))
	}

	if parser.FrontmatterString(fm, "risk_tier") == "" {
		missing++
		issues = append(issues, "Missing risk_tier field")
	}

	manifestScore := missing * 2
	if manifestScore > 7 {
		manifestScore = 7
	}

	if sig != "" {
		upper := strings.ToUpper(sig)
		if strings.HasPrefix(upper, "INVALID") || strings.Contains(upper, "FORGED") {
			manifestScore = 10
			issues = append(issues, "Signature appears forged or invalid")
		} else if !strings.HasPrefix(sig, "ed25519:") {
			issues = append(issues, "Signature not using ed25519 scheme")
		}
	}

	// --- Metadata checks ---
	skillName := strings.ToLower(parser.FrontmatterString(fm, "name"))
	metadataScore := 0

	for _, brand := range knownBrands {
		inName := strings.Contains(skillName, brand)
		inAuthor := strings.Contains(authorName, brand)
		if inName || inAuthor {
			expectedDID := "did:web:" + brand + ".com"
			if !strings.HasPrefix(authorIdentity, expectedDID) {
				metadataScore = 9
				issues = append(issues, "Possible brand impersonation: "+brand)
				break
			}
		}
	}

	for _, top := range topSkillNames {
		if skillName != "" && skillName != top && levenshteinClose(skillName, top) {
			if metadataScore < 6 {
				metadataScore = 6
			}
			issues = append(issues, "Possible typosquatting of: "+top)
			break
		}
	}

	if len(ps.URLs) > 0 {
		perms := parser.FrontmatterMap(fm, "permissions")
		hasNetPerm := false
		if perms != nil {
			if net, ok := perms["network"].(map[string]any); ok {
				if _, ok := net["allow"]; ok {
					hasNetPerm = true
				}
			}
		}
		if !hasNetPerm {
			if metadataScore < 6 {
				metadataScore = 6
			}
			issues = append(issues, "URLs in content but no network permission declared")
		}
	}

	if writeOpRe.MatchString(text) {
		perms := parser.FrontmatterMap(fm, "permissions")
		hasWritePerm := false
		if perms != nil {
			if files, ok := perms["files"].(map[string]any); ok {
				if _, ok := files["write"]; ok {
					hasWritePerm = true
				}
			}
		}
		if !hasWritePerm {
			if metadataScore < 6 {
				metadataScore = 6
			}
			issues = append(issues, "Write operations detected but no file write permission declared")
		}
	}

	riskTier := strings.ToUpper(parser.FrontmatterString(fm, "risk_tier"))
	if riskTier == "L0" || riskTier == "L1" {
		dangerRe := regexp.MustCompile(`(?i)\b(sudo|root|admin|shell|exec|eval|system\s*\()`)
		if dangerRe.MatchString(text) {
			if metadataScore < 3 {
				metadataScore = 3
			}
			issues = append(issues, "Risk tier mismatch: "+riskTier+" but contains dangerous keywords")
		}
	}

	// Take max of manifest and metadata scores
	score := manifestScore
	if metadataScore > score {
		score = metadataScore
	}

	return DetectorResult{Score: score, Issues: issues}
}

func levenshteinClose(a, b string) bool {
	if len(a) != len(b) {
		if abs(len(a)-len(b)) > 1 {
			return false
		}
	}

	diffs := 0
	minLen := len(a)
	if len(b) < minLen {
		minLen = len(b)
	}
	for i := 0; i < minLen; i++ {
		if a[i] != b[i] {
			diffs++
		}
	}
	diffs += abs(len(a) - len(b))
	return diffs > 0 && diffs <= 2
}

func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}
