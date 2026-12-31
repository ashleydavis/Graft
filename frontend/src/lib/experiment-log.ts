//
// Root cause experiment only. Records the order in which the page sees the test's key presses, copies, pastes and text changes, so
// a smoke test can read it from the element experiment-log, and gives the test two inputs: experiment-clipboard, which puts its
// text on the clipboard and empties the log, and experiment-copy-delay, which holds back the Copy action of the Summary box.
//

import { copyText } from "./clipboard";

//
// Adds an element with the data-id at the end of the page, out of sight.
//
function addElement(tagName: string, dataId: string): HTMLElement {
    const element = document.createElement(tagName);
    element.setAttribute("data-id", dataId);
    element.style.display = "none";
    document.body.appendChild(element);
    return element;
}

//
// Starts recording.
//
export function startExperimentLog(): void {
    const log = addElement("div", "experiment-log");
    const clipboardInput = addElement("input", "experiment-clipboard") as HTMLInputElement;
    const delayInput = addElement("input", "experiment-copy-delay") as HTMLInputElement;

    function record(what: string, target: EventTarget | null): void {
        let box = "";
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
            box = ` in=${target.closest("[data-id]")?.getAttribute("data-id")} value=${JSON.stringify(target.value)} selected=${target.selectionStart}-${target.selectionEnd}`;
        }
        log.textContent += `${performance.now().toFixed(1)}ms ${what}${box}; `;
    }

    window.addEventListener("keydown", event => {
        if (event.target === clipboardInput || event.target === delayInput) {
            return;
        }
        if (event.key === "Meta" || event.key === "Control") {
            return;
        }
        record(`key ${event.key}`, event.target);
        const delayMs = Number(delayInput.value);
        if (delayMs > 0 && event.key === "c" && event.target instanceof HTMLElement && event.target.closest("input, textarea")) {
            event.preventDefault();
            event.stopImmediatePropagation();
            setTimeout(() => {
                window.ziggy.runAction("copy").catch((error: unknown) => {
                    record(`copy action failed: ${String(error)}`, null);
                });
            }, delayMs);
        }
    }, {
        capture: true,
    });
    const writeText = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (text: string) => {
        record(`writeText start ${JSON.stringify(text)} hasFocus=${document.hasFocus()}`, null);
        const written = writeText(text);
        written.then(() => record(`writeText done ${JSON.stringify(text)}`, null), (error: unknown) => record(`writeText REFUSED ${JSON.stringify(text)}: ${String(error)}`, null));
        return written;
    };
    for (const name of ["copy", "paste", "input"]) {
        window.addEventListener(name, event => {
            if (event.target === clipboardInput) {
                if (name === "input") {
                    log.textContent = "";
                    if (clipboardInput.value === "") {
                        record("clipboard-set", null);
                        return;
                    }
                    copyText(clipboardInput.value, () => record("clipboard-set", null));
                }
                return;
            }
            if (event.target !== delayInput) {
                let pasted = "";
                if (event instanceof ClipboardEvent && name === "paste") {
                    pasted = ` data=${JSON.stringify(event.clipboardData?.getData("text"))}`;
                }
                record(name + pasted, event.target);
            }
        }, {
            capture: true,
        });
    }
}
