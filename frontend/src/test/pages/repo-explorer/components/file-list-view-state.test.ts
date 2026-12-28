//
// Tests the file list view state: that the hook shows the tree until the read of Graft's state file
// ends and then the view the file holds, that changing the view saves it with window.ziggy.setState,
// that a view picked before the read ends is kept, that cycling moves through the views in the
// order T moves through them, and that a failed read or write is logged with what to expect.
//

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { IJsonValue, IZiggyBridge } from "ziggy";
import { fileListViewStateKey, saveFileListView, useFileListView } from "../../../../pages/repo-explorer/components/file-list-view-state";
import { installFakeZiggy } from "../../../fake-ziggy";

//
// The fake window.ziggy the view state uses, with every value setState was asked to write, as
// [key path, value], in order, and how many times the state file was read.
//
interface IFakeStateZiggy extends Pick<IZiggyBridge, "getState" | "setState"> {
    // Every value setState was asked to write, as [key path, value], in order.
    stateWrites: [string, IJsonValue | undefined][];

    // How many times the state file was read.
    readCount: number;
}

interface IFakeStateZiggyOptions {
    // The view the state file holds, or undefined for none.
    savedView?: IJsonValue;

    // When given, getState fails with it.
    getStateError?: Error;

    // When given, setState fails with it.
    setStateError?: Error;
}

//
// Puts the fake on window.ziggy and returns it.
//
function installFakeStateZiggy(options: IFakeStateZiggyOptions): IFakeStateZiggy {
    const fake: IFakeStateZiggy = {
        stateWrites: [],
        readCount: 0,
        getState<TValue extends IJsonValue>(path: string): Promise<TValue | undefined> {
            expect(path).toBe(fileListViewStateKey);
            fake.readCount += 1;
            if (options.getStateError !== undefined) {
                return Promise.reject(options.getStateError);
            }
            //
            // The caller picks TValue, so a guard cannot narrow the saved view to it. The fake
            // returns whatever the test saved, as the real state file does.
            //
            return Promise.resolve(options.savedView as TValue | undefined);
        },
        setState(path: string, value: IJsonValue | undefined): Promise<void> {
            expect(path).toBe(fileListViewStateKey);
            fake.stateWrites.push([path, value]);
            if (options.setStateError !== undefined) {
                return Promise.reject(options.setStateError);
            }
            return Promise.resolve();
        },
    };
    return installFakeZiggy(fake);
}

afterEach(cleanup);

describe("useFileListView", () => {
    test("shows the tree until the read of the state file ends, then the view the file holds", async () => {
        const ziggy = installFakeStateZiggy({
            savedView: "columns",
        });
        const { result } = renderHook(() => useFileListView());
        expect(result.current.view).toBe("tree");
        await waitFor(() => expect(result.current.view).toBe("columns"));
        expect(ziggy.readCount).toBe(1);
    });

    test("shows the tree when the state file holds no view or a value that names none", async () => {
        installFakeStateZiggy({});
        const empty = renderHook(() => useFileListView());
        await waitFor(() => expect(empty.result.current.view).toBe("tree"));
        expect(empty.result.current.view).toBe("tree");
        cleanup();
        installFakeStateZiggy({
            savedView: "sideways",
        });
        const odd = renderHook(() => useFileListView());
        await waitFor(() => expect(odd.result.current.view).toBe("tree"));
    });

    test("saves the view in the state file when it changes and cycles through the views in the order T moves through them", async () => {
        const ziggy = installFakeStateZiggy({});
        const { result } = renderHook(() => useFileListView());
        await waitFor(() => expect(ziggy.readCount).toBe(1));
        act(() => result.current.cycleView());
        expect(result.current.view).toBe("paths");
        act(() => result.current.cycleView());
        expect(result.current.view).toBe("columns");
        act(() => result.current.cycleView());
        expect(result.current.view).toBe("tree");
        expect(ziggy.stateWrites).toEqual([
            [fileListViewStateKey, "paths"],
            [fileListViewStateKey, "columns"],
            [fileListViewStateKey, "tree"],
        ]);
    });

    test("sets the view the controls pick and saves it", async () => {
        const ziggy = installFakeStateZiggy({
            savedView: "tree",
        });
        const { result } = renderHook(() => useFileListView());
        await waitFor(() => expect(result.current.view).toBe("tree"));
        act(() => result.current.setView("paths"));
        expect(result.current.view).toBe("paths");
        expect(ziggy.stateWrites).toEqual([[fileListViewStateKey, "paths"]]);
    });

    test("keeps a view picked before the read of the state file ends", async () => {
        let resolveRead: (value: IJsonValue | undefined) => void = () => undefined;
        const fake: IFakeStateZiggy = {
            stateWrites: [],
            readCount: 0,
            getState<TValue extends IJsonValue>(path: string): Promise<TValue | undefined> {
                expect(path).toBe(fileListViewStateKey);
                fake.readCount += 1;
                return new Promise<TValue | undefined>(resolve => {
                    //
                    // The test resolves the read with the view it holds, which is any JSON value,
                    // and the caller picks TValue, so the resolve call is cast to it.
                    //
                    resolveRead = value => resolve(value as TValue | undefined);
                });
            },
            setState(path: string, value: IJsonValue | undefined): Promise<void> {
                fake.stateWrites.push([path, value]);
                return Promise.resolve();
            },
        };
        installFakeZiggy(fake);
        const { result } = renderHook(() => useFileListView());
        act(() => result.current.setView("paths"));
        expect(result.current.view).toBe("paths");
        await act(async () => resolveRead("columns"));
        expect(result.current.view).toBe("paths");
    });

    test("logs a failed read with what to expect and shows the tree", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
        installFakeStateZiggy({
            getStateError: new Error("the state file could not be read"),
        });
        const { result } = renderHook(() => useFileListView());
        await waitFor(() => expect(errorSpy).toHaveBeenCalled());
        expect(result.current.view).toBe("tree");
        errorSpy.mockRestore();
    });

    test("logs a failed write with what to expect and keeps the view on screen", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
        installFakeStateZiggy({
            setStateError: new Error("the state file could not be written"),
        });
        const { result } = renderHook(() => useFileListView());
        await waitFor(() => expect(result.current.view).toBe("tree"));
        act(() => result.current.cycleView());
        await waitFor(() => expect(errorSpy).toHaveBeenCalled());
        expect(result.current.view).toBe("paths");
        errorSpy.mockRestore();
    });
});

describe("saveFileListView", () => {
    test("writes the view at its key path in the state file", () => {
        const ziggy = installFakeStateZiggy({});
        saveFileListView("tree");
        expect(ziggy.stateWrites).toEqual([[fileListViewStateKey, "tree"]]);
    });
});
