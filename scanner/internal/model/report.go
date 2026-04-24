package model

// Risk levels
const (
	RiskMinimal  = "MINIMAL"
	RiskLow      = "LOW"
	RiskModerate = "MODERATE"
	RiskHigh     = "HIGH"
	RiskCritical = "CRITICAL"
)

// Actions
const (
	ActionAllow    = "ALLOW"
	ActionWarn     = "WARN"
	ActionMonitor  = "MONITOR"
	ActionRestrict = "RESTRICT"
	ActionBlock    = "BLOCK"
)

type DimensionScores struct {
	E int `json:"E"` // Execution
	I int `json:"I"` // Intent
	D int `json:"D"` // Data
	P int `json:"P"` // Privilege
	S int `json:"S"` // Supply Chain
	T int `json:"T"` // Trust
}

type AuditTrail struct {
	ScannedAt         string `json:"scannedAt"`
	ScannerVersion    string `json:"scannerVersion"`
	SignatureVerified bool   `json:"signatureVerified"`
}

type SkillReport struct {
	SkillID              string              `json:"skill_id"`
	RiskScore            float64             `json:"risk_score"`
	RiskLevel            string              `json:"risk_level"`
	Action               string              `json:"action"`
	InstantBlockTrigger  *string             `json:"instant_block_trigger"`
	LethalTrifectaActive bool                `json:"lethal_trifecta_active"`
	Dimensions           DimensionScores     `json:"dimensions"`
	Domains              []string            `json:"domains"`
	Issues               map[string][]string `json:"issues"`
	AuditTrail           AuditTrail          `json:"audit_trail"`
}
