#!/usr/bin/env bash

#
# Prints the latest performance test results for one host name or workflow as tables, with each
# timing beside its budget and its previous run, so the developer sees at a glance which timings
# are over budget or slower than before. See show-perf-results.md.
#

set -eu
set -o pipefail

#
# The project's perf-tests/ directory, two levels above this script, where the performance tests
# write their results and keep their budgets.
#
PERF_TESTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/perf-tests"

#
# A median more than 10% above the previous run's is marked SLOWER, the same margin at which the
# performance tests print their warning.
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
    echo "Usage: show-perf-results.sh <host-or-workflow> [results-file] [budgets-file]"
    echo "Prints the latest performance test results for the host name or workflow name given."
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
# The host name or workflow name whose results are shown, from the first argument.
#
WHERE="$1"

if [ -z "$WHERE" ]; then
    echo "The host or workflow name is empty. Give the name the results were recorded under." >&2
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
# Formats a number of milliseconds to one decimal place with its unit, for a table cell.
#
def milliseconds:
    assert(type == "number"; "a millisecond value is a \(type) instead of a number")
    | "\(. * 10 | round / 10) ms"
    | assert(endswith(" ms"); "a formatted millisecond value lacks its unit");

#
# Formats a number of milliseconds as milliseconds does, or "-" for a missing value, for the cold
# start and budget cells, which a timing may lack.
#
def optional_milliseconds:
    assert(type | IN("null", "number"); "an optional millisecond value is a \(type)")
    | if . == null then
        "-"
    else
        milliseconds
    end
    | assert(type == "string"; "a formatted optional millisecond value is a \(type)");

#
# Formats a whole percentage with its sign, so a rise reads as "+12%" and a fall as "-12%".
#
def signed_percent:
    assert(type == "number"; "a percentage is a \(type) instead of a number")
    | assert(. == floor; "the percentage \(.) is not whole")
    | if . > 0 then
        "+\(.)%"
    else
        "\(.)%"
    end;

#
# Returns the change from the previous value to this one as a signed whole percentage, or "-"
# when there is no previous value to compare with.
#
def change($previous):
    assert(type == "number"; "a value is a \(type) instead of a number")
    | if $previous == null then
        "-"
    else
        if $previous > 0 then
            (. - $previous) / $previous * 100 | round | signed_percent
        else
            "-"
        end
    end
    | assert(type == "string"; "a formatted change is a \(type)");

#
# Formats a median as a whole percentage of its budget, or "-" when the timing has no budget, so
# the table shows how close each timing is to its budget.
#
def percent_of_budget($budget):
    assert(type == "number"; "a median is a \(type) instead of a number")
    | if $budget == null then
        "-"
    else
        "\(. / $budget * 100 | round)%"
    end
    | assert(type == "string"; "a formatted percentage of budget is a \(type)");

#
# Returns SLOWER when the median is more than the slower ratio above the previous run median, and
# the fallback status otherwise, so a slowdown shows even when the timing is within its budget.
#
def previous_run_status($previousMedian; $fallback):
    assert(type == "number"; "a median is a \(type) instead of a number")
    | assert(($fallback | type) == "string"; "a fallback status is a \($fallback | type)")
    | if $previousMedian == null then
        $fallback
    else
        if . > $previousMedian * $slowerRatio then
            "SLOWER"
        else
            $fallback
        end
    end;

#
# Returns the status of a median: OVER BUDGET beats SLOWER, which beats no budget, which beats ok,
# so the worst problem with a timing is the one shown.
#
def status($budget; $previousMedian):
    assert(type == "number"; "a median is a \(type) instead of a number")
    | assert($previousMedian | type | IN("null", "number"); "a previous median is a \($previousMedian | type)")
    | if $budget == null then
        previous_run_status($previousMedian; "no budget")
    else
        if . > $budget then
            "OVER BUDGET"
        else
            previous_run_status($previousMedian; "ok")
        end
    end
    | assert(IN("OVER BUDGET", "SLOWER", "no budget", "ok"); "unknown status \(.)");

#
# Returns the sort rank of a status, so problems sort to the top of the timings table.
#
def severity:
    assert(type == "string"; "a status is a \(type) instead of a string")
    | {
        "OVER BUDGET": 0,
        "SLOWER": 1,
        "no budget": 2,
        "ok": 3,
    }[.]
    | assert(type == "number"; "a status has no sort rank");

#
# Pads a string with spaces on the right to the width, so the cells of a column line up.
#
def pad($width):
    assert(type == "string"; "a table cell is a \(type) instead of a string")
    | assert(($width | type) == "number"; "a column width is a \($width | type)")
    | assert(length <= $width; "the cell \(tojson) is wider than its column")
    | if length < $width then
        . + (" " * ($width - length))
    else
        .
    end;

#
# Lays out rows of strings as lines with aligned columns, the first row being the heading, so the
# report reads as tables in a terminal.
#
def table:
    assert(type == "array"; "a table is a \(type) instead of an array")
    | assert(length > 0; "a table has no heading row")
    | assert(map(length) | unique | length == 1; "the rows of a table differ in length")
    | . as $rows
    | [range(0; $rows[0] | length) as $column | $rows | map(.[$column] | length) | max] as $widths
    | $rows[]
    | [range(0; length) as $column | .[$column] | pad($widths[$column])]
    | join("  ")
    | sub(" +$"; "");

($results
    | map(require("time") | require("commit") | require("where") | require("scenario") | require("timings") | require("resources"))
    | map(select(.where == $where))) as $lines
| if ($lines | length) == 0 then
    error("\($resultsFile) has no results for \"\($where)\". Give the host name or workflow name the results were recorded under.")
  else
    .
  end
| ($budgets[$where] // {}) as $whereBudgets
| [$lines | group_by([.scenario, size_key])[] | {
        latest: .[-1],
        previous: .[-2],
    }] as $groups
| [$groups[]
    | .latest as $latest
    | .previous as $previous
    | $latest.timings
    | to_entries[]
    | .key as $timing
    | .value.medianMs as $median
    | $whereBudgets[$latest.scenario][$latest | size_key][$timing] as $budget
    | $previous.timings[$timing].medianMs as $previousMedian
    | ($median | status($budget; $previousMedian)) as $status
    | {
        status: $status,
        cells: [
            $latest.scenario,
            ($latest | size_key),
            $timing,
            ($median | milliseconds),
            (.value.p95Ms | milliseconds),
            (.value.coldMs | optional_milliseconds),
            ($budget | optional_milliseconds),
            ($median | percent_of_budget($budget)),
            ($median | change($previousMedian)),
            $status
        ],
    }] as $timingRows
| [$groups[]
    | .latest as $latest
    | .previous as $previous
    | $latest.resources
    | to_entries[]
    | .key as $resource
    | [
        $latest.scenario,
        ($latest | size_key),
        $resource,
        "\(.value)",
        (.value | change($previous.resources[$resource]))
    ]] as $resourceRows
| ($lines[-1]) as $lastLine
| "Performance results for \($where). Latest run: commit \($lastLine.commit) at \($lastLine.time).",
  "",
  "\([$timingRows[] | select(.status == "OVER BUDGET")] | length) over budget, \([$timingRows[] | select(.status == "SLOWER")] | length) slower, \([$timingRows[] | select(.status == "no budget")] | length) with no budget, \([$timingRows[] | select(.status == "ok")] | length) ok.",
  "",
  "Timings (latest run of each scenario and repo size):",
  "",
  ([["SCENARIO", "SIZE", "TIMING", "MEDIAN", "P95", "COLD", "BUDGET", "OF BUDGET", "CHANGE", "STATUS"]]
      + ($timingRows | sort_by([(.status | severity), .cells[0], .cells[1], .cells[2]]) | map(.cells))
      | table),
  "",
  "Resources (latest run of each scenario and repo size):",
  "",
  ([["SCENARIO", "SIZE", "RESOURCE", "VALUE", "CHANGE"]] + $resourceRows | table)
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
# Prints the report for the host or workflow name in $1 from the results file in $2 and the budgets
# file in $3. The results file holds one JSON object per line, so it is read as a stream of values.
# The budgets file holds one JSON object.
# Usage: print_report <host-or-workflow> <results-file> <budgets-file>
#
print_report() {
    if [ "$#" -ne 3 ]; then
        fail_assertion "print_report takes 3 arguments and was given $#"
    fi
    if [ -z "$1" ]; then
        fail_assertion "the host or workflow name is empty"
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
        echo "$3 holds no JSON object. It must hold one object keyed by host name or workflow name." >&2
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
