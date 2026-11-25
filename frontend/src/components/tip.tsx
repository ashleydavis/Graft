//
// The content of a tooltip that needs more than a name: a bold line naming what a control does
// and a quieter line under it with its keys or what it means, as the style guide's tooltips with a
// title and a detail are laid out.
//

import { JSX } from "react";

//
// What a tooltip with a title and a detail shows.
//
export interface ITipProps {
    // What the control does, in bold.
    title: string;

    // The keys of the control or what it means, under the title.
    detail: string;
}

//
// Shows the title in bold and the detail under it, a little smaller and softer, so a reader takes
// in the name first and the explanation after.
//
export function Tip({ title, detail }: ITipProps): JSX.Element {
    return (
        <span className="flex flex-col gap-1">
            <span className="font-[var(--weight-bold)]">{title}</span>
            <span className="text-[length:var(--text-xs)] font-[var(--weight-normal)] opacity-80">{detail}</span>
        </span>
    );
}
