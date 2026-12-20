//
// The welcome page: the page Graft starts on, shown while no repo is open, with Graft's mark, name
// and what it is, and a button that opens a local repo.
//

import { faCodeBranch, faFolderOpen } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Avatar, Button } from "@mui/material";
import { JSX, useEffect } from "react";
import { openRepoActionName } from "../../lib/open-repo";
import { recordPerfMark } from "../../lib/perf-marks";
import { SPLASH_DATA_ID } from "../../lib/splash";

//
// The data-id of the welcome page's Open repo button. main.tsx looks for it to know the button is
// drawn, so the page can record that it is usable once the splash is gone.
//
export const WELCOME_OPEN_REPO_BUTTON_DATA_ID = "welcome-open-repo-button";

//
// Logs that the welcome page's Open repo button could not run the open-repo action, with what to
// look at, because the button has no other way to report it.
//
export function reportOpenRepoFailure(error: unknown): void {
    console.error(`Graft could not run the ${openRepoActionName} action from the welcome page's Open repo button: ${String(error)}. No repo was opened, so look at the backend's log for why the action failed.`);
}

//
// Shows Graft's mark, name and what it is, and a button that opens a local repo, so a user who has
// just started Graft sees which app they are in and how to start using it. The mark is the one the
// About page shows, so both pages show Graft the same way. The content sits in the middle of the
// main content area, because it is all the page holds. The button runs the open-repo action, the
// one the File menu's "Open repo" item runs, so both open a repo the same way: the action's
// handler, which the layout registers, shows the directory picker and opens the directory chosen on
// the repo explorer page. In test mode it records the performance marks welcome:shown once it is
// on the page, welcome:usable when its Open repo button is drawn and the splash is gone, and
// open-repo:clicked when the button is clicked, which the performance tests time.
//
export function WelcomePage(): JSX.Element {
    useEffect(() => {
        recordPerfMark("welcome:shown");
        //
        // The page is usable once its Open repo button is drawn and the splash is gone. The splash is
        // usually still up when the page mounts, and showSplashScreen then records the mark once the
        // splash goes; this covers a page mounted after the splash has gone.
        //
        if (document.querySelector(`[data-id="${SPLASH_DATA_ID}"]`) === null) {
            recordPerfMark("welcome:usable");
        }
    }, []);
    return (
        <main data-id="welcome-page" className="graft-page-in flex min-h-full flex-col items-center justify-center gap-[var(--space-6)] p-[var(--space-8)] text-center">
            <Avatar data-id="welcome-icon">
                <FontAwesomeIcon icon={faCodeBranch} />
            </Avatar>
            <div className="flex flex-col items-center gap-[var(--space-2)]">
                <h1 data-id="welcome-heading" className="text-[length:var(--text-2xl)] font-[var(--weight-bold)] text-[var(--color-text)]">
                    Graft
                </h1>
                <p data-id="welcome-description" className="max-w-md text-[var(--color-text-muted)]">
                    A desktop Git client. Open a local Git repo to start working with it.
                </p>
            </div>
            <Button
                data-id={WELCOME_OPEN_REPO_BUTTON_DATA_ID}
                variant="contained"
                size="large"
                startIcon={<FontAwesomeIcon icon={faFolderOpen} />}
                onClick={() => {
                    recordPerfMark("open-repo:clicked");
                    window.ziggy.runAction(openRepoActionName).catch(reportOpenRepoFailure);
                }}
            >
                Open repo
            </Button>
        </main>
    );
}
