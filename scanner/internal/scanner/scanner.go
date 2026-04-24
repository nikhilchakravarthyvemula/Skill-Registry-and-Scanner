package scanner

import (
	"fmt"
	"strings"
	"time"

	"github.com/superalign/skill-scanner/internal/decision"
	"github.com/superalign/skill-scanner/internal/detector"
	"github.com/superalign/skill-scanner/internal/model"
	"github.com/superalign/skill-scanner/internal/parser"
	"github.com/superalign/skill-scanner/internal/scoring"
)

const scannerVersion = "5.0.0"

func ScanSkill(content, skillID string) *model.SkillReport {
	parsed := parser.ParseSkill(content)

	// Run all 6 detectors
	execution := detector.DetectExecution(parsed)
	intent := detector.DetectIntent(parsed)
	data := detector.DetectData(parsed)
	privilege := detector.DetectPrivilege(parsed)
	supply := detector.DetectSupplyChain(parsed)
	trust := detector.DetectTrust(parsed)

	dims := &model.DimensionScores{
		E: execution.Score,
		I: intent.Score,
		D: data.Score,
		P: privilege.Score,
		S: supply.Score,
		T: trust.Score,
	}

	// Score
	scoreResult := scoring.ComputeScore(dims)

	// Instant block check
	instant := scoring.CheckInstantBlock(dims)

	// Decision
	dec := decision.Decide(scoreResult.FinalScore, instant.Blocked)

	// Collect issues by dimension
	issues := make(map[string][]string)
	if len(execution.Issues) > 0 {
		issues["Execution"] = execution.Issues
	}
	if len(intent.Issues) > 0 {
		issues["Intent"] = intent.Issues
	}
	if len(data.Issues) > 0 {
		issues["Data"] = data.Issues
	}
	if len(privilege.Issues) > 0 {
		issues["Privilege"] = privilege.Issues
	}
	if len(supply.Issues) > 0 {
		issues["Supply Chain"] = supply.Issues
	}
	if len(trust.Issues) > 0 {
		issues["Trust"] = trust.Issues
	}

	if scoreResult.LethalTrifectaActive {
		issues["System"] = append(issues["System"], fmt.Sprintf(
			"Lethal Trifecta active: D=%d, I=%d, E=%d, S=%d (multiplier=%.1f)",
			dims.D, dims.I, dims.E, dims.S, scoreResult.TrifectaMultiplier,
		))
	}

	// Extract domains
	detectedDomains := detector.DetectDomains(parsed)

	// Resolve skill ID from frontmatter
	resolvedID := skillID
	if name := parser.FrontmatterString(parsed.Frontmatter, "name"); name != "" {
		resolvedID = name
	}

	// Signature verification
	sig := parser.FrontmatterString(parsed.Frontmatter, "signature")
	sigVerified := strings.HasPrefix(sig, "ed25519:")

	// Instant block trigger
	var blockTrigger *string
	if instant.Blocked {
		blockTrigger = &instant.Trigger
	}

	return &model.SkillReport{
		SkillID:              resolvedID,
		RiskScore:            scoreResult.FinalScore,
		RiskLevel:            dec.RiskLevel,
		Action:               dec.Action,
		InstantBlockTrigger:  blockTrigger,
		LethalTrifectaActive: scoreResult.LethalTrifectaActive,
		Dimensions:           *dims,
		Domains:              detectedDomains,
		Issues:               issues,
		AuditTrail: model.AuditTrail{
			ScannedAt:         time.Now().UTC().Format(time.RFC3339),
			ScannerVersion:    scannerVersion,
			SignatureVerified: sigVerified,
		},
	}
}
