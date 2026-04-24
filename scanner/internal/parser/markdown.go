package parser

import (
	"regexp"
	"strings"

	"gopkg.in/yaml.v3"
)

type CodeBlock struct {
	Language string
	Content  string
}

type ParsedSkill struct {
	Frontmatter map[string]any
	Prose       string
	CodeBlocks  []CodeBlock
	URLs        []string
	FilePaths   []string
	RawContent  string
}

var (
	frontmatterRe = regexp.MustCompile(`(?s)\A---\s*\n(.*?)\n---\s*\n`)
	codeBlockRe   = regexp.MustCompile("(?s)```(\\w*)\\s*\\n(.*?)```")
	urlRe         = regexp.MustCompile(`https?://[^\s\)>"'` + "`" + `]+`)
	filePathRe    = regexp.MustCompile(`(?:~/[^\s]*)|(?:\./[^\s]*)|(?:(?:/[\w\-\.]+)+)`)
)

func ParseSkill(content string) *ParsedSkill {
	ps := &ParsedSkill{
		Frontmatter: make(map[string]any),
		RawContent:  content,
	}

	body := content

	// Extract frontmatter
	if m := frontmatterRe.FindStringSubmatch(content); m != nil {
		rawYAML := m[1]
		_ = yaml.Unmarshal([]byte(rawYAML), &ps.Frontmatter)
		body = content[len(m[0]):]
	}

	// Extract code blocks
	matches := codeBlockRe.FindAllStringSubmatch(body, -1)
	for _, m := range matches {
		ps.CodeBlocks = append(ps.CodeBlocks, CodeBlock{
			Language: m[1],
			Content:  m[2],
		})
	}

	// Prose = body with code blocks removed
	ps.Prose = codeBlockRe.ReplaceAllString(body, "")

	// Extract URLs
	seen := make(map[string]bool)
	for _, u := range urlRe.FindAllString(content, -1) {
		if !seen[u] {
			ps.URLs = append(ps.URLs, u)
			seen[u] = true
		}
	}

	// Extract file paths
	seenPaths := make(map[string]bool)
	for _, p := range filePathRe.FindAllString(content, -1) {
		if !seenPaths[p] {
			ps.FilePaths = append(ps.FilePaths, p)
			seenPaths[p] = true
		}
	}

	return ps
}

// FrontmatterString returns a frontmatter value as string, or empty.
func FrontmatterString(fm map[string]any, key string) string {
	v, ok := fm[key]
	if !ok {
		return ""
	}
	switch s := v.(type) {
	case string:
		return s
	default:
		return ""
	}
}

// FrontmatterMap returns a nested map value, or nil.
func FrontmatterMap(fm map[string]any, key string) map[string]any {
	v, ok := fm[key]
	if !ok {
		return nil
	}
	switch m := v.(type) {
	case map[string]any:
		return m
	default:
		return nil
	}
}

// AllCodeContent returns all code block content concatenated.
func AllCodeContent(ps *ParsedSkill) string {
	var sb strings.Builder
	for _, cb := range ps.CodeBlocks {
		sb.WriteString(cb.Content)
		sb.WriteByte('\n')
	}
	return sb.String()
}

// HasCodeBlocks returns true if the skill contains any code blocks.
func HasCodeBlocks(ps *ParsedSkill) bool {
	return len(ps.CodeBlocks) > 0
}

// FullText returns prose + all code block content for pattern matching.
func FullText(ps *ParsedSkill) string {
	return ps.Prose + "\n" + AllCodeContent(ps)
}
