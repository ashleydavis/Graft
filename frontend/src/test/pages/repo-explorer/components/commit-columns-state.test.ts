//
// Tests which columns of the commit list show: that the hook reads each column's key from Graft's
// state file as it first shows and starts with the columns the file holds, that a failed read is
// logged and the columns fall back to the defaults, that changing a column saves it at the column's
// key path, that a change made before the reads end is kept and that a failed save is logged. Each
// test puts a fake window.ziggy whose state file holds what the test gives.
//

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { IJsonValue, IZiggyBridge } from "ziggy";
import { useSavedCommitColumns } from "../../../../pages/repo-explorer/components/commit-columns-state";
import { installFakeZiggy } from "../../../fake-ziggy";

//
// The fake window.ziggy the columns code uses, with what it was asked to do.
//
interface IFakeStateZiggy extends Pick<IZiggyBridge, "getState" | "setState"> {
    // Every key path getState was asked to read, in order.
    stateReads: string[];

    // Every value setState was asked to write, as [key path, value], in order.
    stateWrites: [string, IJsonValue | undefined][];

    // Ends the read getState started for the key path, with the value the test gives.
    endRead(path: string, value: IJsonValue | undefined): void;
}

//
// How the fake starts: the calls that fail.
//
interface IFakeStateZiggyOptions {
    // When given, getState fails with it.
    getStateError?: Error;

    // When given, setState fails with it.
    setStateError?: Error;
}

//
// Puts the fake on window.ziggy and returns it. Its getState reads wait until the test ends them,
// so a test can change a column before its read ends.
//
function installFakeStateZiggy(options: IFakeStateZiggyOptions): IFakeStateZiggy {
    const endReads = new Map<string, (value: IJsonValue | undefined) => void>();
    const fake: IFakeStateZiggy = {
        stateReads: [],
        stateWrites: [],
        endRead(path: string, value: IJsonValue | undefined): void {
            endReads.get(path)?.(value);
        },
        getState<TValue extends IJsonValue>(path: string): Promise<TValue | undefined> {
            fake.stateReads.push(path);
            if (options.getStateError !== undefined) {
                return Promise.reject(options.getStateError);
            }
            return new Promise(resolve => {
                //
                // The caller picks TValue, so the stored resolver takes any state file value and
                // hands it to the caller's resolve, as the real state file does.
                //
                endReads.set(path, value => resolve(value as TValue | undefined));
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

describe("useSavedCommitColumns", () => {
    test("starts with the defaults and reads each column's key from the state file", () => {
        const ziggy = installFakeStateZiggy({});
        const { result } = renderHook(() => useSavedCommitColumns());
        expect(result.current.columns).toEqual({
            badges: true,
            author: false,
            date: false,
            hash: false,
        });
        expect(ziggy.stateReads).toEqual([
            "commits.columns.badges",
            "commits.columns.author",
            "commits.columns.date",
            "commits.columns.hash",
        ]);
        expect(ziggy.stateWrites).toEqual([]);
    });

    test("starts with the columns the state file holds", async () => {
        const ziggy = installFakeStateZiggy({});
        const { result } = renderHook(() => useSavedCommitColumns());
        await act(async () => {
            ziggy.endRead("commits.columns.badges", false);
            ziggy.endRead("commits.columns.author", true);
            ziggy.endRead("commits.columns.date", true);
            ziggy.endRead("commits.columns.hash", undefined);
        });
        expect(result.current.columns).toEqual({
            badges: false,
            author: true,
            date: true,
            hash: false,
        });
    });

    test("logs a failed read with the key path and what to expect, and keeps the defaults", async () => {
        installFakeStateZiggy({
            getStateError: new Error("bad file"),
        });
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const { result } = renderHook(() => useSavedCommitColumns());
        await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(4));
        expect(consoleError).toHaveBeenCalledWith("Graft could not read whether the badges column of the commit list shows from its state file at commits.columns.badges: Error: bad file. The column starts as it does by default until it is changed.");
        expect(result.current.columns).toEqual({
            badges: true,
            author: false,
            date: false,
            hash: false,
        });
    });

    test("changes a column and saves it at the column's key path", () => {
        const ziggy = installFakeStateZiggy({});
        const { result } = renderHook(() => useSavedCommitColumns());
        act(() => {
            result.current.changeColumn("author", true);
        });
        expect(result.current.columns.author).toBe(true);
        expect(ziggy.stateWrites).toEqual([["commits.columns.author", true]]);
        act(() => {
            result.current.changeColumn("badges", false);
        });
        expect(result.current.columns.badges).toBe(false);
        expect(ziggy.stateWrites).toEqual([
            ["commits.columns.author", true],
            ["commits.columns.badges", false],
        ]);
    });

    test("keeps a change made before the read ends, because it is newer than the saved one", async () => {
        const ziggy = installFakeStateZiggy({});
        const { result } = renderHook(() => useSavedCommitColumns());
        act(() => {
            result.current.changeColumn("author", true);
        });
        await act(async () => {
            ziggy.endRead("commits.columns.author", false);
        });
        expect(result.current.columns.author).toBe(true);
    });

    test("logs a failed save with the key path and what to expect, and keeps the column as it is", async () => {
        installFakeStateZiggy({
            setStateError: new Error("disk full"),
        });
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const { result } = renderHook(() => useSavedCommitColumns());
        act(() => {
            result.current.changeColumn("date", true);
        });
        expect(result.current.columns.date).toBe(true);
        await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(1));
        expect(consoleError).toHaveBeenCalledWith("Graft could not save whether the date column of the commit list shows in its state file at commits.columns.date: Error: disk full. The column stays as it is until Graft closes, and the next run starts as the file holds.");
    });
});