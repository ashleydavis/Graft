# Performance tests

Graft's performance tests run on generated test repos at small, medium and large sizes, so they measure Graft on the same repos on every machine and every run.

## Performance test repos

```bash
./scripts/test/generate-perf-test-repos.sh all
```

Generates the small, medium and large performance test repos into the project's `tmp/perf-test-repos/`, with the same commits and hashes on every run. `scripts/test/generate-perf-test-repos.md` gives the size of each repo and the large repo's deep directory, wide directory, binary files and big diffs.
