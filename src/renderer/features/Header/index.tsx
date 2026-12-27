import { useProjectInfo } from "../../contexts/ProjectInfoContext";
import { useProjectContent } from "../../contexts/ProjectContentContext";
import { useFeedback } from "../../contexts/FeedbackContext";
import { Button } from "../../components/Button";
import { NavigationControls } from "../Navigation/NavigationControls";

export function Header() {
  const { connected, contentPath, loading } = useProjectInfo();
  const { projectPath } = useProjectInfo();
  const { loadProjectContent } = useProjectContent();
  const { showFeedback, clearFeedback } = useFeedback();

  const publishContent = async (projectPath: string): Promise<string> => {
    await window.rosewood.generateProjectImporters(projectPath);
    const result = await window.rosewood.pushProjectContent(projectPath);
    return result === "empty-tree"
      ? "No changes to publish"
      : "Content published successfully";
  };

  const handlePullPushContent = async (action: "refresh" | "publish") => {
    clearFeedback();
    try {
      const result =
        action === "refresh"
          ? await window.rosewood.pullProjectContent(projectPath)
          : await publishContent(projectPath);
      if (action === "refresh") await loadProjectContent();
      showFeedback({
        type: "success",
        message: `◆ ${result}`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unexpected error";
      showFeedback({
        type: "error",
        message,
      });
    }
  };

  return (
    <header className="p-6 flex flex-row justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-5">
          <h1 className="font-josefin text-3xl font-bold">
            ROSEWOOD -{" "}
            <span className=" text-rosewood-accent">CONTENT MANAGER</span>
          </h1>
          <NavigationControls />
        </div>

        <div className=" flex flex-row font-light text-sm">
          <span>Learning with Ghosts</span>
          <span className=" font-bold mx-1">◆ Status:</span>
          <span>
            {loading
              ? "◆ Loading..."
              : connected
                ? "CONNECTED:"
                : "DISCONNECTED:"}
          </span>
          <span className=" font-bold mx-1">◆ Path:</span>
          <span>{contentPath}</span>
        </div>
      </div>
      <div>
        <div className="flex gap-4">
          <Button
            variant="light"
            onClick={() => handlePullPushContent("refresh")}
          >
            Refresh Project
          </Button>
          <Button
            variant="accent"
            onClick={() => handlePullPushContent("publish")}
          >
            Publish Project
          </Button>
        </div>
      </div>
    </header>
  );
}

