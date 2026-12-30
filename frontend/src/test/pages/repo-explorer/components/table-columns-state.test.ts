//
// Tests what the columns of one of Graft's tables are set to: that each column's choice and width
// are read from Graft's state file as the table first shows, that a change to either is saved at
// its own key path and a reset puts every column back and clears both keys, that a change made
// before the reads end is kept, that a saved width is kept inside the column's limits and that a
// failed read, save or reset is logged. Each test puts a fake window.ziggy whose state file holds
// what the test gives.
//

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { IJsonValue, IZiggyBridge } from "ziggy";
import { changesTableColumns, commitTableColumns, defaultColumnChoices } from "../../../../lib/table-columns";
import { useSavedTableColumns } from "../../../../pages/repo-explorer/components/table-columns-state";
import { installFakeZiggy } from "../../../fake-ziggy";

//
// The fake window.ziggy the table columns code uses, with what it was asked to do.
//
interface IFakeTableZiggy extends Pick<IZiggyBridge, "getState" | "setState"> {
    // Every key path getState was asked to read, in order.
    stateReads: string[];

    // Every value setState was asked to write, as [key path, value], in order.
    stateWrites: [string, IJsonValue | undefined][];

    // Ends every read getState started, with the value the state file holds at each key path.
    endReads(values: Record<string, IJsonValue | undefined>): void;
}

//
// One read of the state file the hook started and the test has yet to end.
//
interface IPendingRead {
    // The key path the hook read.
    path: string;

    // Ends the read with the value the state file holds at the key path.
    endRead(value: IJsonValue | undefined): void;
}

//
// How the fake starts: the calls that fail.
//
interface IFakeTableZiggyOptions {
    // When given, getState fails with it.
    getStateError?: Error;

    // When given, setState fails with it.
    setStateError?: Error;
}

//
// Puts the fake on window.ziggy and returns it. Its getState reads wait until the test ends them,
// so a test can change a column before the reads end.
//
function installFakeTableZiggy(options: IFakeTableZiggyOptions): IFakeTableZiggy {
    //
    // Each read the hook started, with the key path it read and the call that ends it, so a test
    // can hand the state file's values over and every read resolves with the value at its own key.
    //
    const pendingReads: IPendingRead[] = [];
    const fake: IFakeTableZiggy = {
        stateReads: [],
        stateWrites: [],
        endReads(values: Record<string, IJsonValue | undefined>): void {
            for (const pendingRead of pendingReads.splice(0, pendingReads.length)) {
                pendingRead.endRead(values[pendingRead.path]);
            }
        },
        getState<TValue extends IJsonValue>(path: string): Promise<TValue | undefined> {
            fake.stateReads.push(path);
            if (options.getStateError !== undefined) {
                return Promise.reject(options.getStateError);
            }
            return new Promise(resolve => {
                pendingReads.push({
                    path,
                    endRead: value => {
                        //
                        // The caller picks TValue, so a guard cannot narrow the saved value to it.
                        // The fake returns whatever the test gives, as the real state file does.
                        //
                        resolve(value as TValue | undefined);
                    },
                });
            });
        },
        setState(path: string, value: IJsonValue | undefined): Promise<void> {
            fake.stateWrites.push([path, value]);
            if (options.setStateError !== undefined) {
                return Promise.reject(options.setStateError);
            }
            return Promise.resolve();
        },
    };
    return installFakeZiggy(fake);
}

afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
});

describe("useSavedTableColumns", () => {
    test("starts at the choices the columns start at and reads every column's choice and width", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        expect(result.current.choices).toEqual(defaultColumnChoices(commitTableColumns));
        expect(ziggy.stateReads).toEqual([
            "commits.columns.message",
            "commits.widths.message",
            "commits.columns.badges",
            "commits.widths.badges",
            "commits.columns.author",
            "commits.widths.author",
            "commits.columns.date",
            "commits.widths.date",
            "commits.columns.hash",
            "commits.widths.hash",
        ]);
        expect(ziggy.stateWrites).toEqual([]);
        await act(async () => {
            ziggy.endReads({});
        });
        expect(result.current.choices).toEqual(defaultColumnChoices(commitTableColumns));
    });

    test("takes the choice and the width the state file holds", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await act(async () => {
            ziggy.endReads({
                "commits.columns.author": true,
                "commits.widths.author": 120,
            });
        });
        expect(result.current.choices.author).toEqual({
            shown: true,
            widthPx: 120,
        });
        expect(result.current.choices.message).toEqual({
            shown: true,
            widthPx: undefined,
        });
    });

    test("keeps a saved width inside the column's limits, in case the file was edited outside Graft", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await act(async () => {
            ziggy.endReads({
                "commits.widths.author": 4000,
            });
        });
        expect(result.current.choices.author.widthPx).toBe(400);
    });

    test("shows or hides a column and saves the choice at the column's own key", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await act(async () => {
            ziggy.endReads({});
        });
        act(() => {
            result.current.changeShown("author", true);
        });
        expect(result.current.choices.author.shown).toBe(true);
        expect(ziggy.stateWrites).toEqual([["commits.columns.author", true]]);
    });

    test("keeps the width a column was dragged to when its switch is flipped", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await act(async () => {
            ziggy.endReads({});
        });
        act(() => {
            result.current.changeWidth("author", 120);
        });
        act(() => {
            result.current.changeShown("author", true);
        });
        expect(result.current.choices.author).toEqual({
            shown: true,
            widthPx: 120,
        });
    });

    test("sets a column's width inside its limits and saves it at the column's own width key", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await act(async () => {
            ziggy.endReads({});
        });
        act(() => {
            result.current.changeWidth("author", 4000);
        });
        expect(result.current.choices.author.widthPx).toBe(400);
        expect(ziggy.stateWrites).toEqual([["commits.widths.author", 400]]);
    });

    test("puts every column back to the choice and width it starts at and clears both keys", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("changes", changesTableColumns));
        await act(async () => {
            ziggy.endReads({
                "changes.columns.status": true,
                "changes.widths.status": 90,
            });
        });
        act(() => {
            result.current.resetColumns();
        });
        expect(result.current.choices).toEqual(defaultColumnChoices(changesTableColumns));
        expect(ziggy.stateWrites).toEqual([
            ["changes.columns.status", false],
            ["changes.widths.status", undefined],
            ["changes.columns.file", true],
            ["changes.widths.file", undefined],
        ]);
    });

    test("keeps a change made before the reads end, because it is newer than the saved ones", async () => {
        const ziggy = installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        act(() => {
            result.current.changeShown("author", true);
            result.current.changeWidth("date", 90);
        });
        await act(async () => {
            ziggy.endReads({
                "commits.columns.author": false,
                "commits.widths.date": 52,
            });
        });
        expect(result.current.choices.author.shown).toBe(true);
        expect(result.current.choices.date.widthPx).toBe(90);
    });

    test("logs a failed read of a choice with the key path and what to expect, and keeps the column's default", async () => {
        installFakeTableZiggy({
            getStateError: new Error("bad file"),
        });
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(commitTableColumns.length * 2));
        expect(consoleError).toHaveBeenCalledWith("Graft could not read whether the Message column shows from its state file at commits.columns.message: Error: bad file. The column starts as it does by default until it is changed.");
        expect(consoleError).toHaveBeenCalledWith("Graft could not read the width of the Message column from its state file at commits.widths.message: Error: bad file. The column starts at the width it does by default until it is dragged.");
        expect(result.current.choices).toEqual(defaultColumnChoices(commitTableColumns));
    });

    test("logs a failed save of a choice with the key path and what to expect", async () => {
        const ziggy = installFakeTableZiggy({
            setStateError: new Error("disk full"),
        });
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await act(async () => {
            ziggy.endReads({});
        });
        act(() => {
            result.current.changeShown("hash", true);
        });
        await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(1));
        expect(consoleError).toHaveBeenCalledWith("Graft could not save whether the Hash column shows in its state file at commits.columns.hash: Error: disk full. The column stays as it is until Graft closes, and the next run starts as the file holds.");
        expect(result.current.choices.hash.shown).toBe(true);
    });

    test("logs a failed save of a width with the key path and what to expect", async () => {
        const ziggy = installFakeTableZiggy({
            setStateError: new Error("disk full"),
        });
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const { result } = renderHook(() => useSavedTableColumns("commits", commitTableColumns));
        await act(async () => {
            ziggy.endReads({});
        });
        act(() => {
            result.current.changeWidth("hash", 90);
        });
        await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(1));
        expect(consoleError).toHaveBeenCalledWith("Graft could not save the width of the Hash column in its state file at commits.widths.hash: Error: disk full. The column stays as it is until Graft closes, and the next run starts as the file holds.");
    });

    test("logs a failed write of each key a reset clears", async () => {
        const ziggy = installFakeTableZiggy({
            setStateError: new Error("disk full"),
        });
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const { result } = renderHook(() => useSavedTableColumns("changes", changesTableColumns));
        await act(async () => {
            ziggy.endReads({});
        });
        act(() => {
            result.current.resetColumns();
        });
        await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(changesTableColumns.length * 2));
        expect(result.current.choices).toEqual(defaultColumnChoices(changesTableColumns));
    });

    test("throws for a column the table does not have, naming the fault and the columns it does have", () => {
        installFakeTableZiggy({});
        const { result } = renderHook(() => useSavedTableColumns("changes", changesTableColumns));
        expect(() => result.current.changeShown("author", true)).toThrow("Graft was asked for the author column, which the table does not have.");
        expect(() => result.current.changeWidth("author", 90)).toThrow("Graft was asked for the author column, which the table does not have.");
    });
});