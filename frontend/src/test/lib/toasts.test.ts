//
// Tests the list of toasts: a new toast goes at the end, under the others, the oldest are dropped
// beyond TOAST_LIMIT and a closed toast is taken out with the others kept in order.
//

import { IToast, TOAST_LIMIT, toastsWithNew, toastsWithout } from "../../lib/toasts";

//
// Makes the toast with the id, with text naming it.
//
function toastOf(id: number): IToast {
    return {
        id,
        text: `Error ${id}.`,
    };
}

describe("toastsWithNew", () => {
    test("adds the first toast to an empty list", () => {
        expect(toastsWithNew([], toastOf(1))).toEqual([toastOf(1)]);
    });

    test("adds a new toast at the end, under the toasts already there", () => {
        expect(toastsWithNew([toastOf(1), toastOf(2)], toastOf(3))).toEqual([toastOf(1), toastOf(2), toastOf(3)]);
    });

    test("keeps TOAST_LIMIT toasts at most, dropping the oldest", () => {
        let toasts: IToast[] = [];
        for (let id = 1; id <= TOAST_LIMIT + 2; id += 1) {
            toasts = toastsWithNew(toasts, toastOf(id));
        }
        expect(toasts.length).toBe(TOAST_LIMIT);
        expect(toasts[0]).toEqual(toastOf(3));
        expect(toasts[TOAST_LIMIT - 1]).toEqual(toastOf(TOAST_LIMIT + 2));
    });

    test("leaves the list it is given as it was", () => {
        const toasts = [toastOf(1)];
        toastsWithNew(toasts, toastOf(2));
        expect(toasts).toEqual([toastOf(1)]);
    });
});

describe("toastsWithout", () => {
    test("takes out the toast with the id and keeps the others in order", () => {
        expect(toastsWithout([toastOf(1), toastOf(2), toastOf(3)], 2)).toEqual([toastOf(1), toastOf(3)]);
    });

    test("leaves the list as it was when no toast has the id", () => {
        expect(toastsWithout([toastOf(1)], 5)).toEqual([toastOf(1)]);
    });
});
