//
// The open-repo action's handler, which opens the repo the directory the user picks is in, at the
// repo's root, and shows it in the repo explorer, registered by the hook OpenRepoAction calls.
//

import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { openPage } from "../lib/navigation";
import { openPickedRepo, openRepoActionName } from "../lib/open-repo";
import { recordPerfMark } from "../lib/perf-marks";
import { openRepoAtRoot } from "../lib/repo-root";
import { useRepo } from "./repo-context";
import { useToasts } from "./toasts";

//
// Registers the handler of the open-repo action for as long as the component that calls it is
// shown. OpenRepoAction calls it, because it is inside the router, the open repo's context and the
// error toasts for as long as the window is open. The handler opens the root of the repo the picked
// folder is in, or the folder itself with an error toast when the root cannot be found. The handler
// is registered once: openRepo, navigate and showError only call the provider's state setters, the
// router and the toasts' state setter, which stay the same for as long as the layout is shown, so
// the first render's handler stays current.
//
export function useOpenRepoAction(): void {
    const navigate = useNavigate();
    const { openRepo } = useRepo();
    const { showError } = useToasts();
    useEffect(() => {
        window.ziggy.registerAction(openRepoActionName, () => {
            //
            // The performance tests time opening another repo from here: the mark records that the
            // user chose Open repo, before the folder picker shows and the repo opens in place of
            // the one open before. The welcome page's Open repo button runs this action too, so
            // the mark is recorded there as well.
            //
            recordPerfMark("open-repo:action-clicked");
            openPickedRepo(pickedRepoPath => openRepoAtRoot(pickedRepoPath, repoPath => {
                openRepo(repoPath);
                openPage(navigate, "/repo-explorer");
            }, showError));
        });
        return () => {
            window.ziggy.removeAction(openRepoActionName);
        };
    }, []);
}

//
// Renders null and calls useOpenRepoAction, so the layout registers the open-repo action's handler
// from inside its error toasts.
//
export function OpenRepoAction(): null {
    useOpenRepoAction();
    return null;
}
