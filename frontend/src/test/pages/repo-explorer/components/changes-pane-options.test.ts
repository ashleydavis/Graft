//
// Tests the changes pane's column options: renders the group and checks it lists every column of the
// file lists with its name, what the column shows and its switch, that each switch shows whether its
// column shows and reports the column and whether it shows, and that the Reset columns button
// reports its click.
//

import { fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { changesTableColumns, defaultColumnChoices } from "../../../../lib/table-columns";
import { ChangesPaneOptions } from "../../../../pages/repo-explorer/components/changes-pane-options";

//
// Returns the element with the data-id, searching the whole page because the drop-down draws
// outside the pane, and fails the test when there is none.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    expect(element).toBeInstanceOf(HTMLElement);
    //
    // The checks above have already failed the test when the element is missing or not one.
    //
    return element as HTMLElement;
}

//
// The mocks the options report to.
//
interface IRenderedOptions {
    // The mock called with a column's id and whether it shows.
    onChangeColumn: jest.Mock;

    // The mock called when the Reset columns button is clicked.
    onResetColumns: jest.Mock;
}

//
// Renders the options with the choices the columns start at and returns the mocks the options
// report to.
//
function renderOptions(): IRenderedOptions {
    const onChangeColumn = jest.fn();
    const onResetColumns = jest.fn();
    render(createElement(ChangesPaneOptions, {
        columns: changesTableColumns,
        choices: defaultColumnChoices(changesTableColumns),
        onChangeColumn,
        onResetColumns,
    }));
    return {
        onChangeColumn,
        onResetColumns,
    };
}

//
// Reads a column's switch, the MUI Switch's input, by its data-id.
//
function columnToggleOf(columnId: string): HTMLInputElement {
    const toggle = document.querySelector<HTMLElement>(`[data-id="changes-pane-options-toggle-column-${columnId}"]`);
    expect(toggle).toBeInstanceOf(HTMLElement);
    expect(toggle).toBeInstanceOf(HTMLInputElement);
    //
    // The checks above have already failed the test when the toggle is missing or not an input.
    //
    return toggle as HTMLInputElement;
}

describe("ChangesPaneOptions", () => {
    test("lists every column of the file lists under a Columns heading with its name, what it shows and its switch", () => {
        renderOptions();
        expect(elementWithDataId("changes-pane-options-columns-heading").textContent).toBe("Columns");
        for (const { id, label, detail } of changesTableColumns) {
            const toggle = columnToggleOf(id);
            expect(toggle.getAttribute("aria-label")).toBe(`Show the ${label.toLowerCase()} column`);
            const row = toggle.closest("div.grid");
            expect(row?.textContent).toBe(`${label}${detail}`);
        }
    });

    test("shows each switch as its column shows, with no saved choice the file on and the status off", () => {
        renderOptions();
        expect(columnToggleOf("file").checked).toBe(true);
        expect(columnToggleOf("status").checked).toBe(false);
    });

    test("a switch reports the column and whether it shows", () => {
        const { onChangeColumn } = renderOptions();
        fireEvent.click(columnToggleOf("status"));
        expect(onChangeColumn).toHaveBeenLastCalledWith("status", true);
        fireEvent.click(columnToggleOf("file"));
        expect(onChangeColumn).toHaveBeenLastCalledWith("file", false);
    });

    test("has a Reset columns button under the switches that reports its click", () => {
        const { onResetColumns } = renderOptions();
        const button = elementWithDataId("changes-pane-options-reset-columns");
        expect(button.textContent).toBe("Reset columns");
        fireEvent.click(button);
        expect(onResetColumns).toHaveBeenCalledTimes(1);
    });
});