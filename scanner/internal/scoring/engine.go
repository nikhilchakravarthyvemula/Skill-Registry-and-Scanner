package scoring

import (
	"math"

	"github.com/superalign/skill-scanner/internal/model"
)

var DefaultWeights = map[string]float64{
	"E": 0.30,
	"I": 0.15,
	"D": 0.20,
	"P": 0.15,
	"S": 0.10,
	"T": 0.10,
}

type ScoreResult struct {
	RawScore             float64
	FinalScore           float64
	LethalTrifectaActive bool
	TrifectaMultiplier   float64
}

func ComputeScore(dims *model.DimensionScores) ScoreResult {
	values := map[string]int{
		"E": dims.E, "I": dims.I, "D": dims.D,
		"P": dims.P, "S": dims.S, "T": dims.T,
	}

	rawScore := 0.0
	for key, weight := range DefaultWeights {
		rawScore += weight * float64(values[key])
	}
	rawScore = math.Round(rawScore*10000) / 10000

	lethalActive, multiplier := computeLethalTrifecta(dims)

	finalScore := rawScore * multiplier
	if finalScore < 0 {
		finalScore = 0
	}
	if finalScore > 10 {
		finalScore = 10
	}
	finalScore = math.Round(finalScore*100) / 100

	return ScoreResult{
		RawScore:             rawScore,
		FinalScore:           finalScore,
		LethalTrifectaActive: lethalActive,
		TrifectaMultiplier:   multiplier,
	}
}

func computeLethalTrifecta(dims *model.DimensionScores) (bool, float64) {
	hasData := dims.D > 3
	hasIntent := dims.I > 3
	hasExecOrSupply := dims.E > 3 || dims.S > 3

	if hasData && hasIntent && hasExecOrSupply {
		return true, 1.4
	}
	if hasData && hasExecOrSupply {
		return false, 1.2
	}
	return false, 1.0
}
