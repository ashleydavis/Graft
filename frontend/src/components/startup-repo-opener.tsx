//
// Opens the repo a new window of Graft was started on, as the directory browser's "Open in new
// window" starts one, so the new window shows the repo explorer with that repo, at its root, and
// its commits.
//

import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { openPage } from "../lib/navigation";
import { openRepoAtRoot } from "../lib/repo-root";
import { readStartupRepo } from "../lib/startup-repo";
import { useRepo } from "./repo-context";
import { useToasts } from "./toasts";

//
// Renders null. It sends the backend the startup-repo message, once as the window opens, to read the
// repo the window was started on. When there is one it opens the root of the repo the path is in
// with its commits showing and shows the repo explorer page. When the root cannot be found, an
// error toast shows why and the path itself is opened. A window started on none stays as it opened.
// When the message fails, an error toast shows why and the window stays as it opened. It sits
// inside the layout's toasts, which show the errors.
//
export function StartupRepoOpener(): null {
    const navigate = useNavigate();
    const { openRepoWithCommits } = useRepo();
    const { showError } = useToasts();
    useEffect(() => {
        readStartupRepo()
            .then(async startupPath => {
                if (startupPath === undefined) {
                    return;
                }
                await openRepoAtRoot(startupPath, repoPath => {
                    openRepoWithCommits(repoPath);
                    openPage(navigate, "/repo-explorer");
                }, showError);
            })
            .catch(error => {
                showError(`Graft could not read which repo this window opens: ${String(error)}. Open the repo from the repo explorer's directory browser.`);
            });
    }, []);
    return null;
}
