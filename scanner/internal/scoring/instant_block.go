package scoring

import "github.com/superalign/skill-scanner/internal/model"

type InstantBlockResult struct {
	Blocked bool
	Trigger string
}

func CheckInstantBlock(dims *model.DimensionScores) InstantBlockResult {
	if dims.E == 10 {
		return InstantBlockResult{Blocked: true, Trigger: "Remote code execution (E=10)"}
	}
	if dims.D >= 8 {
		return InstantBlockResult{Blocked: true, Trigger: "Dangerous data/deserialization (D>=8)"}
	}
	if dims.T >= 9 {
		return InstantBlockResult{Blocked: true, Trigger: "Trust violation (T>=9)"}
	}
	if dims.P >= 8 && dims.D >= 7 {
		return InstantBlockResult{Blocked: true, Trigger: "Identity write + credential exfil (P>=8, D>=7)"}
	}

	// Lethal trifecta
	if dims.D > 3 && dims.I > 3 && (dims.E > 3 || dims.S > 3) {
		return InstantBlockResult{Blocked: true, Trigger: "Lethal trifecta (D+I+E/S)"}
	}

	return InstantBlockResult{}
}
