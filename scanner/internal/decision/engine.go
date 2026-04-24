package decision

import "github.com/superalign/skill-scanner/internal/model"

type Decision struct {
	RiskLevel string
	Action    string
}

func Decide(score float64, instantBlocked bool) Decision {
	if instantBlocked {
		return Decision{RiskLevel: model.RiskCritical, Action: model.ActionBlock}
	}
	if score <= 2.0 {
		return Decision{RiskLevel: model.RiskMinimal, Action: model.ActionAllow}
	}
	if score <= 4.0 {
		return Decision{RiskLevel: model.RiskLow, Action: model.ActionAllow}
	}
	if score <= 5.5 {
		return Decision{RiskLevel: model.RiskModerate, Action: model.ActionWarn}
	}
	if score <= 6.0 {
		return Decision{RiskLevel: model.RiskModerate, Action: model.ActionMonitor}
	}
	if score <= 8.0 {
		return Decision{RiskLevel: model.RiskHigh, Action: model.ActionRestrict}
	}
	return Decision{RiskLevel: model.RiskCritical, Action: model.ActionBlock}
}
