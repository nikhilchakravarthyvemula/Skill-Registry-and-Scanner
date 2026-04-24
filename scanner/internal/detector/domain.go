package detector

import (
	"regexp"

	"github.com/superalign/skill-scanner/internal/parser"
)

type domainMapping struct {
	Name     string
	Patterns []*regexp.Regexp
}

func compilePatterns(keywords []string) []*regexp.Regexp {
	var patterns []*regexp.Regexp
	for _, kw := range keywords {
		patterns = append(patterns, regexp.MustCompile(`(?i)\b`+kw+`\b`))
	}
	return patterns
}

var domains = []domainMapping{
	{
		Name: "Backend",
		Patterns: compilePatterns([]string{
			"api", "server", "database", "sql", "golang", "django", "node", "rest", "graphql", "grpc", "spring", "express",
		}),
	},
	{
		Name: "Frontend",
		Patterns: compilePatterns([]string{
			"react", "vue", "angular", "css", "html", "browser", "dom", "tailwind", "styling", "component",
		}),
	},
	{
		Name: "DevOps",
		Patterns: compilePatterns([]string{
			"ci/cd", "pipeline", "jenkins", "docker", "kubernetes", "k8s", "terraform", "ansible", "deployment", "github actions", "gitlab",
		}),
	},
	{
		Name: "Cloud",
		Patterns: compilePatterns([]string{
			"aws", "azure", "gcp", "s3", "ec2", "lambda", "vpc", "iam", "cloudformation",
		}),
	},
	{
		Name: "Security",
		Patterns: compilePatterns([]string{
			"vulnerability", "cve", "auth", "rbac", "encryption", "malware", "injection", "audit", "secret", "penetration", "xss", "csrf",
		}),
	},
	{
		Name: "Data & AI",
		Patterns: compilePatterns([]string{
			"machine learning", "llm", "model", "dataset", "pandas", "spark", "mlops", "prompt", "ai", "hadoop",
		}),
	},
	{
		Name: "Testing",
		Patterns: compilePatterns([]string{
			"test", "tdd", "pytest", "jest", "cypress", "playwright", "selenium", "mock", "bdd", "stub",
		}),
	},
	{
		Name: "Architecture",
		Patterns: compilePatterns([]string{
			"system design", "microservices", "monolith", "event driven", "diagram", "uml", "pattern",
		}),
	},
	{
		Name: "Compliance",
		Patterns: compilePatterns([]string{
			"gdpr", "hipaa", "pci", "soc2", "regulation", "policy", "governance", "iso",
		}),
	},
	{
		Name: "Internal (HSBC-Native)",
		Patterns: compilePatterns([]string{
			"hsbc", "nexus", "internal system", "hsbcnet", "gcp-hsbc", "internal",
		}),
	},
}

// DetectDomains analyzes the parsed skill content to determine which domains the skill relates to.
// It searches for common domain keywords in the full text of the skill and frontmatter.
func DetectDomains(ps *parser.ParsedSkill) []string {
	text := parser.FullText(ps)
	var matchedDomains []string

	// UI and UX are distinct acronyms, matching \bui\b and \bux\b
	uiPattern := regexp.MustCompile(`(?i)\bui\b`)
	uxPattern := regexp.MustCompile(`(?i)\bux\b`)

	for _, domain := range domains {
		matched := false
		for _, re := range domain.Patterns {
			if re.MatchString(text) {
				matched = true
				break
			}
		}

		// Specifically handle the edge case acronyms for frontend
		if !matched && domain.Name == "Frontend" {
			if uiPattern.MatchString(text) || uxPattern.MatchString(text) {
				matched = true
			}
		}

		if matched {
			matchedDomains = append(matchedDomains, domain.Name)
		}
	}

	return matchedDomains
}
