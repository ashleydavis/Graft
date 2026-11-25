//
// Tests the tooltip content with a title and a detail: that it shows the title in bold and the
// detail under it in the smaller text.
//

import { render } from "@testing-library/react";
import { createElement } from "react";
import { Tip } from "../../components/tip";

describe("Tip", () => {
    test("shows the title in bold and the detail under it", () => {
        const { container } = render(createElement(Tip, {
            title: "Expand all",
            detail: "Key: A",
        }));
        const parts = container.querySelectorAll("span > span");
        expect(parts[0].textContent).toBe("Expand all");
        expect(parts[0].classList.contains("font-[var(--weight-bold)]")).toBe(true);
        expect(parts[1].textContent).toBe("Key: A");
        expect(parts[1].classList.contains("text-[length:var(--text-xs)]")).toBe(true);
    });
});
