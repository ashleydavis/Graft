#!/usr/bin/env bash

#
# Prints the latest performance test results for one machine or workflow in a few short lines:
# each timing's median and a note marking whether it is over budget, slower than the last run, has
# no budget or is ok, so the developer sees at a glance how Graft performs. See
# show-perf-results.md.
#

set -eu
set -o pipefail

#
# The project's perf-tests/ directory, two levels above this script, where the performance tests
# write their results and keep their budgets.
#
PERF_TESTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/perf-tests"

#
# A median more than 10% above the previous run's is marked SLOWER, the same margin as the slowdown
# warning the performance tests print, so the report and the warning agree.
#
SLOWER_RATIO=1.1

#
# Prints how to run the script, for a run with no arguments or too many arguments.
#
print_usage() {
    if [ "$#" -ne 0 ]; then
        echo "Assertion failed in show-perf-results.sh: print_usage takes no arguments." >&2
        exit 3
    fi
    echo "Usage: show-perf-results.sh <machine-or-workflow> [results-file] [budgets-file]"
    echo "Prints the latest performance test results for the machine id or workflow name given."
    echo "The files default to $PERF_TESTS_DIR/results.jsonl and $PERF_TESTS_DIR/budgets.json."
}

if [ "$#" -eq 0 ]; then
    print_usage
    exit 2
fi

if [ "$#" -gt 3 ]; then
    print_usage >&2
    exit 2
fi

#
# The machine id or workflow name whose results are shown, from the first argument.
#
WHERE="$1"

if [ -z "$WHERE" ]; then
    echo "The machine id or workflow name is empty. Give the name the results were recorded under." >&2
    print_usage >&2
    exit 2
fi

#
# The results file and the budgets file, from the second and third arguments.
#
RESULTS_FILE="${2:-$PERF_TESTS_DIR/results.jsonl}"
BUDGETS_FILE="${3:-$PERF_TESTS_DIR/budgets.json}"

if [ ! -f "$RESULTS_FILE" ]; then
    echo "There is no results file at $RESULTS_FILE. Run bun run test:perf to write one, or give the path of a results file." >&2
    exit 1
fi

if [ ! -f "$BUDGETS_FILE" ]; then
    echo "There is no budgets file at $BUDGETS_FILE. Give the path of the budgets file." >&2
    exit 1
fi

#
# Builds the report from the results lines and the budgets, as text. Kept in jq because jq is the
# one JSON tool every machine that runs Graft's checks has, locked in mise.toml.
#
REPORT_PROGRAM='
#
# Stops the report with the message when the condition is false, for a broken invariant: a bug in
# this script. Passes its input through otherwise, so it can sit at the start of a pipe.
#
def assert($condition; $message):
    if $condition then
        .
    else
        error("Assertion failed in show-perf-results.sh: \($message)")
    end;

#
# Stops the report when a results line lacks a field the report reads, naming the line, so a
# broken results file is reported before any table is printed.
#
def require($field):
    assert(type == "object"; "a results line is a \(type) instead of an object")
    | assert(($field | type) == "string"; "a field name is a \($field | type)")
    | if has($field) then
        .
    else
        error("A results line in \($resultsFile) has no \"\($field)\" field: \(tojson)")
    end;

#
# Returns the repo size of a results line, or "none" for a scenario that opens no repo, so it
# matches the repo size keys of budgets.json.
#
def size_key:
    assert(type == "object"; "a results line is a \(type) instead of an object")
    | assert(has("scenario"); "a results line reached size_key before require checked it")
    | .repoSize // "none";

#
# Returns the heading of a scenario and repo size, such as "open-repo, large repo", or the
# scenario alone for a scenario that opens no repo.
#
def group_heading:
    assert(type == "object"; "a results line is a \(type) instead of an object")
    | assert(.scenario | type == "string"; "a scenario name is not a string")
    | if has("repoSize") then
        "\(.scenario), \(.repoSize) repo"
    else
        .scenario
    end;

#
# Returns the sort rank of a repo size, so small comes before medium and medium before large.
#
def size_rank:
    assert(type == "string"; "a repo size is a \(type) instead of a string")
    | {
        "none": 0,
        "small": 1,
        "medium": 2,
        "large": 3,
    }[.] // 4
    | assert(type == "number"; "a repo size has no sort rank");

#
# Turns a timing name, written <feature>:<step>, into words, so "commit-list:rows-shown" reads as
# "commit list rows shown".
#
def timing_words:
    assert(type == "string"; "a timing name is a \(type) instead of a string")
    | gsub("[:-]"; " ")
    | assert(length > 0; "a timing name is empty");

#
# Returns the line that counts the timings over budget and the timings slower than the last run.
#
def problems_line($overCount; $slowerCount):
    assert(($overCount | type) == "number"; "the over budget count is not a number")
    | assert(($slowerCount | type) == "number"; "the slower count is not a number")
    | if $overCount + $slowerCount == 0 then
        "Nothing is over budget or slower than the last run."
    else
        "\($overCount) over budget, \($slowerCount) slower than the last run."
    end;

#
# Returns the line that counts the timings with no budget, or no line when every one has one.
#
def no_budget_lines($noBudgetCount; $timingCount):
    assert($noBudgetCount <= $timingCount; "more timings have no budget than there are timings")
    | assert($timingCount > 0; "there are no timings")
    | if $noBudgetCount > 0 then
        "\($noBudgetCount) of \($timingCount) timings have no budget."
    else
        empty
    end;

#
# Formats a number of milliseconds as a whole number with its unit, right aligned in a column
# wide enough for any time under 1000 seconds, so the times of every line line up.
#
def milliseconds:
    assert(type == "number"; "a millisecond value is a \(type) instead of a number")
    | "\(round) ms"
    | assert(endswith(" ms"); "a formatted millisecond value lacks its unit")
    | (" " * ([9 - length, 0] | max)) + .;

#
# Pads a string with spaces on the right to the width, so the times after it line up.
#
def pad($width):
    assert(type == "string"; "a label is a \(type) instead of a string")
    | assert(($width | type) == "number"; "a column width is a \($width | type)")
    | if length < $width then
        . + (" " * ($width - length))
    else
        .
    end;

#
# Returns whether a median is over its budget, false for a timing with no budget.
#
def over_budget($budget):
    assert(type == "number"; "a median is a \(type) instead of a number")
    | assert($budget | type | IN("null", "number"); "a budget is a \($budget | type)")
    | if $budget == null then
        false
    else
        . > $budget
    end;

#
# Returns whether a median is more than the slower ratio above the last run median, false when
# there is no last run to compare with.
#
def slower($previousMedian):
    assert(type == "number"; "a median is a \(type) instead of a number")
    | assert($previousMedian | type | IN("null", "number"); "a previous median is a \($previousMedian | type)")
    | if $previousMedian == null then
        false
    else
        if $previousMedian > 0 then
            . > $previousMedian * $slowerRatio
        else
            false
        end
    end;

#
# Returns the note shown after a median: over budget beats slower than the last run, which beats
# no budget, which beats ok, so the worst problem with a timing is the one shown.
#
def note($budget; $previousMedian):
    assert(type == "number"; "a median is a \(type) instead of a number")
    | assert($previousMedian | type | IN("null", "number"); "a previous median is a \($previousMedian | type)")
    | . as $median
    | if over_budget($budget) then
        "OVER BUDGET (budget \($budget | round) ms)"
    else
        if slower($previousMedian) then
            "SLOWER: \(($median - $previousMedian) / $previousMedian * 100 | round)% slower than the last run"
        else
            if $budget == null then
                "no budget"
            else
                "ok"
            end
        end
    end
    | assert(type == "string"; "a note is a \(type)");

($results
    | map(require("time") | require("commit") | require("where") | require("scenario") | require("timings"))
    | map(select(.where == $where))) as $lines
| if ($lines | length) == 0 then
    error("\($resultsFile) has no results for \"\($where)\". Give the machine id or workflow name the results were recorded under.")
  else
    .
  end
| ($budgets[$where] // {}) as $whereBudgets
| [$lines
    | group_by([.scenario, size_key])[]
    | .[-1] as $latest
    | .[-2] as $previous
    | {
        scenario: $latest.scenario,
        sizeRank: ($latest | size_key | size_rank),
        heading: ($latest | group_heading),
        rows: [$latest.timings
            | to_entries[]
            | .key as $timing
            | .value.medianMs as $median
            | $whereBudgets[$latest.scenario][$latest | size_key][$timing] as $budget
            | {
                label: ($timing | timing_words),
                median: ($median | milliseconds),
                hasBudget: ($budget != null),
                note: ($median | note($budget; $previous.timings[$timing].medianMs)),
            }],
    }]
| sort_by([.scenario, .sizeRank]) as $groups
| ([$groups[].rows[].label | length] | max) as $labelWidth
| [$groups[].rows[].note] as $notes
| ([$notes[] | select(startswith("OVER BUDGET"))] | length) as $overCount
| ([$notes[] | select(startswith("SLOWER"))] | length) as $slowerCount
| ([$groups[].rows[] | select(.hasBudget | not)] | length) as $noBudgetCount
| ($lines | max_by(.time)) as $lastLine
| "Graft performance on \($where)",
  "Latest run: commit \($lastLine.commit[0:7]) at \($lastLine.time)",
  "",
  problems_line($overCount; $slowerCount),
  no_budget_lines($noBudgetCount; $notes | length),
  ($groups[] | "", .heading, (.rows[] | "  \(.label | pad($labelWidth))  \(.median)   \(.note)")),
  "",
  "Each time is the median of the measured runs."
'

#
# Fails the run with the message, for a broken invariant: a bug in this script.
# Usage: fail_assertion <message>
#
fail_assertion() {
    if [ "$#" -ne 1 ]; then
        echo "Assertion failed in show-perf-results.sh: fail_assertion takes 1 argument and was given $#." >&2
        exit 3
    fi
    echo "Assertion failed in show-perf-results.sh: $1" >&2
    exit 3
}

#
# Prints the report for the machine id or workflow name in $1 from the results file in $2 and the
# budgets file in $3. The results file holds one JSON object per line, so it is read as a stream of
# values. The budgets file holds one JSON object.
# Usage: print_report <machine-or-workflow> <results-file> <budgets-file>
#
print_report() {
    if [ "$#" -ne 3 ]; then
        fail_assertion "print_report takes 3 arguments and was given $#"
    fi
    if [ -z "$1" ]; then
        fail_assertion "the machine id or workflow name is empty"
    fi
    if [ ! -r "$2" ]; then
        fail_assertion "the results file $2 cannot be read"
    fi
    if [ ! -r "$3" ]; then
        fail_assertion "the budgets file $3 cannot be read"
    fi
    local BUDGETS
    if ! BUDGETS="$(jq --compact-output '.' "$3")"; then
        echo "$3 is not valid JSON. Fix the file and run the script again." >&2
        exit 1
    fi
    if [ "${BUDGETS:0:1}" != "{" ]; then
        echo "$3 holds no JSON object. It must hold one object keyed by machine id or workflow name." >&2
        exit 1
    fi
    jq --null-input --raw-output \
        --arg where "$1" \
        --arg resultsFile "$2" \
        --argjson slowerRatio "$SLOWER_RATIO" \
        --argjson budgets "$BUDGETS" \
        --slurpfile results "$2" \
        "$REPORT_PROGRAM" || {
        echo "No report was printed for $1. Fix the problem jq reported above and run the script again." >&2
        exit 1
    }
}

print_report "$WHERE" "$RESULTS_FILE" "$BUDGETS_FILE"
