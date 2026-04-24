.PHONY: build clean test build-all

build:
	go build -o bin/skill-scanner ./cmd/skill-scanner

build-all:
	GOOS=darwin GOARCH=arm64 go build -o bin/skill-scanner-darwin-arm64 ./cmd/skill-scanner
	GOOS=darwin GOARCH=amd64 go build -o bin/skill-scanner-darwin-amd64 ./cmd/skill-scanner
	GOOS=linux  GOARCH=amd64 go build -o bin/skill-scanner-linux-amd64 ./cmd/skill-scanner

clean:
	rm -rf bin/

test:
	go test -v ./...
