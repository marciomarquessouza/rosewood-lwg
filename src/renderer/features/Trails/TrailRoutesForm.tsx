import { useMemo, useState } from "react";
import { FileText, RouteIcon } from "lucide-react";
import { Panel } from "../../components/Panel";
import { Feedback } from "../../components/Feedback";
import { Button } from "../../components/Button";
import { MillerColumns, MillerNode } from "../../components/MillerColumns";
import { useProjectContent } from "../../contexts/ProjectContentContext";
import { useProjectInfo } from "../../contexts/ProjectInfoContext";
import { useFeedback } from "../../contexts/FeedbackContext";
import type { TrailRoute } from "../../../shared/trails";

type TrailNodeType = "route" | "ink" | "form";

function buildTrailContentTree(routes: TrailRoute[]): MillerNode<TrailNodeType>[] {
  return routes.map((route) => ({
    id: route.name,
    name: route.name,
    type: "route",
    childrenTitle: "Path",
    children: route.files.map((file) => ({
      id: file.name,
      name: file.name,
      type: "ink",
      children: [{ id: "editor", name: "Ink editor", type: "form" }],
    })),
  }));
}

interface Draft {
  content: string;
  originalContent: string;
}

export function TrailRoutesForm() {
  const { projectPath } = useProjectInfo();
  const { projectContent, loading, error, loadProjectContent } = useProjectContent();
  const { showFeedback, clearFeedback } = useFeedback();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState(false);

  const routes = projectContent?.trailRoutes;
  const root = useMemo(() => buildTrailContentTree(routes ?? []), [routes]);

  const renderForm = (
    node: MillerNode<TrailNodeType>,
    _selectedIds: string[],
    path: MillerNode<TrailNodeType>[],
  ) => {
    const route = routes?.find((item) => item.name === path[0]?.id);
    const file = route?.files.find((item) => item.name === node.id);
    if (!route || !file) return null;

    const key = JSON.stringify([projectPath, route.name, file.name]);
    const draft = drafts[key] ?? {
      content: file.content,
      originalContent: file.content,
    };
    const dirty = draft.content !== draft.originalContent;
    const stale = draft.originalContent !== file.content;

    const discardDraft = () =>
      setDrafts((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });

    const save = async () => {
      clearFeedback();
      setSaving(true);
      try {
        await window.rosewood.saveTrailFile(
          projectPath,
          route.name,
          file.name,
          draft.content,
          draft.originalContent,
        );
        await loadProjectContent();
        discardDraft();
        showFeedback({ type: "success", message: "Ink file saved" });
      } catch (error) {
        showFeedback({
          type: "error",
          message: error instanceof Error ? error.message : "Unable to save Ink file",
        });
      } finally {
        setSaving(false);
      }
    };

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 w-[min(36rem,45vw)]">
        <label htmlFor="trail-ink-content" className="font-bold">
          {file.name}
        </label>
        <textarea
          id="trail-ink-content"
          aria-label={`Ink source for ${file.name}`}
          className="min-h-0 flex-1 resize-none rounded-md border-2 border-rosewood-ink bg-white p-3 font-mono text-sm outline-none focus:border-rosewood-accent"
          value={draft.content}
          disabled={saving}
          spellCheck={false}
          wrap="off"
          onChange={(event) =>
            setDrafts((previous) => ({
              ...previous,
              [key]: { ...draft, content: event.target.value },
            }))
          }
        />
        {stale && (
          <Feedback variant="error">
            This file changed on disk. Discard your draft to load the latest version.
          </Feedback>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm">{dirty ? "Unsaved changes" : "Saved"}</span>
          <div className="flex gap-2">
            {(dirty || stale) && (
              <Button variant="light" onClick={discardDraft} disabled={saving}>
                Discard
              </Button>
            )}
            <Button
              variant="accent"
              disabled={saving || !dirty || stale}
              onClick={() => void save()}
            >
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Panel
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      header={
        <div className="flex items-center justify-between gap-4">
          <div className="text-2xl font-bold">Trail Routes</div>
          <Button
            variant="light"
            disabled={loading || saving || !projectPath}
            onClick={() => void loadProjectContent()}
          >
            Reload files
          </Button>
        </div>
      }
    >
      {error ? (
        <Feedback variant="error">{error}</Feedback>
      ) : loading && !routes ? (
        <Feedback variant="info">Loading trail routes...</Feedback>
      ) : root.length === 0 ? (
        <Feedback variant="info">No trail routes available</Feedback>
      ) : (
        <MillerColumns
          key={projectPath}
          root={root}
          nodeIcons={{ route: RouteIcon, ink: FileText }}
          isFormNode={(node) => node.type === "form"}
          renderForm={renderForm}
        />
      )}
    </Panel>
  );
}
