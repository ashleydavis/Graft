//
// The repo open in Graft's window, kept in a React context at the root of the app so the layout and
// every page read the same repo and it stays loaded while the user moves between pages.
//

import { createContext, JSX, ReactNode, useContext, useState } from "react";

//
// The open repo and how to open another or close it, which RepoProvider gives every component
// inside it.
//
export interface IRepoContext {
    // The path of the open repo, or undefined while no repo is open.
    repoPath: string | undefined;

    // Counts the repos opened, so the repo explorer shows a repo afresh each time it is opened,
    // even when it is the repo open before.
    openCount: number;

    // Whether the open repo was opened with its commits showing, as the directory browser and a
    // new window opened on a repo open it, so the repo explorer opens the commit pane at once.
    showsCommitsAtStart: boolean;

    // Opens the repo at the path in place of the one open before, with only the repo details pane
    // open, as File, then Open repo does.
    openRepo(repoPath: string): void;

    // Opens the repo at the path in place of the one open before, with its commits showing, as
    // the directory browser does.
    openRepoWithCommits(repoPath: string): void;

    // Closes the open repo, so no repo is open.
    closeRepo(): void;

    // Counts the pulls and pushes that have ended, so the repo explorer reads the open repo's
    // commits again after each, to show the commits pulled and the refs moved.
    syncCount: number;

    // Adds one to syncCount, which the toolbar calls each time a pull or a push ends.
    countSync(): void;
}

//
// What RepoProvider is given: the app inside it.
//
export interface IRepoProviderProps {
    // The app, which reads the open repo with useRepo.
    children: ReactNode;
}

//
// The context RepoProvider fills. It is undefined outside a RepoProvider, which useRepo refuses.
//
export const RepoContext = createContext<IRepoContext | undefined>(undefined);

//
// Keeps the open repo for the components inside it. The frontend owns this state, as it owns the
// rest of the window's state, and it lasts as long as the window, so each run starts afresh.
//
export function RepoProvider({ children }: IRepoProviderProps): JSX.Element {
    const [repoPath, setRepoPath] = useState<string | undefined>(undefined);
    const [openCount, setOpenCount] = useState(0);
    const [showsCommitsAtStart, setShowsCommitsAtStart] = useState(false);
    const [syncCount, setSyncCount] = useState(0);

    //
    // Opens the repo at the path, with its commits showing or not.
    //
    function open(newRepoPath: string, showsCommits: boolean): void {
        if (newRepoPath.length === 0) {
            throw new Error("openRepo was given an empty path, so there is no directory to open. Pass the path of the directory the user chose.");
        }
        setRepoPath(newRepoPath);
        setOpenCount(count => count + 1);
        setShowsCommitsAtStart(showsCommits);
    }

    return (
        <RepoContext.Provider value={{
            repoPath,
            openCount,
            showsCommitsAtStart,
            openRepo: newRepoPath => open(newRepoPath, false),
            openRepoWithCommits: newRepoPath => open(newRepoPath, true),
            closeRepo: () => setRepoPath(undefined),
            syncCount,
            countSync: () => setSyncCount(count => count + 1),
        }}>
            {children}
        </RepoContext.Provider>
    );
}

//
// Reads the open repo and the calls that open and close one, for a component inside RepoProvider.
// It throws when there is no RepoProvider around the component, because the component would
// otherwise never see a repo.
//
export function useRepo(): IRepoContext {
    const context = useContext(RepoContext);
    if (!context) {
        throw new Error("useRepo was called outside RepoProvider, so there is no open repo to read. Render the component inside RepoProvider.");
    }
    return context;
}
