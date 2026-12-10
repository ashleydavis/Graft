//
// Reads and gives the repo a window of Graft opens as it starts: the directory browser's "Open in
// new window" starts the new window with `--open-repo <path>` on its command line, and the backend
// keeps that path for the new window's frontend.
//

//
// The option on Graft's command line that names the repo the new window opens, which the backend
// reads in startup-repo.zig.
//
export const OPEN_REPO_OPTION = "--open-repo";

//
// Makes the arguments that start a new window of Graft with the repo open.
//
export function startupRepoArguments(repoPath: string): string[] {
    return [OPEN_REPO_OPTION, repoPath];
}

//
// Reads the path of the repo this window opens as it starts, or undefined when it was started with
// none. It rejects when the startup-repo message to the backend fails.
//
export async function readStartupRepo(): Promise<string | undefined> {
    const path = await window.ziggy.invoke<string | null>("startup-repo", null);
    if (!path) {
        return undefined;
    }
    return path;
}
