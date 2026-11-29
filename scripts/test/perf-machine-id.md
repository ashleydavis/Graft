# test/perf-machine-id.sh

Prints the id this machine's performance test results and budgets are kept under. `perf-tests/run.sh` records it in every results line as `machine` and `where`, and passes it to `show-perf-results.sh` at the end of a run.

The id is the start of a SHA-256 hash of the machine's systemd machine id (`/etc/machine-id`) with a prefix naming this use. It is the same on every run on one machine and holds no host name or other personal detail, so `perf-tests/results.jsonl` can be committed. `MACHINE_ID_LENGTH`, a constant in the script, sets how many hex characters it keeps.

## How it is invoked

```bash
./scripts/test/perf-machine-id.sh
```

To see the results of this machine:

```bash
./scripts/test/show-perf-results.sh "$(./scripts/test/perf-machine-id.sh)"
```

## Arguments

It takes no arguments.

It exits with 0 when it prints the id. It exits with 1 when `/etc/machine-id` is missing or empty and with 2 when given any argument. A failed assertion, which is a bug in the script, prints a message that starts with `Assertion failed in perf-machine-id.sh` and exits with 3.
