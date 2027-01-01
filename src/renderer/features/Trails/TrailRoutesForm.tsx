import { useEffect, useMemo, useState } from "react";
import { FileText, Plus, RouteIcon } from "lucide-react";
import { Panel } from "../../components/Panel";
import { Feedback } from "../../components/Feedback";
import { Button } from "../../components/Button";
import { Select } from "../../components/Select";
import { InkEditor } from "../../components/InkEditor";
import { MillerColumns, MillerNode } from "../../components/MillerColumns";
import { useProjectContent } from "../../contexts/ProjectContentContext";
import { useProjectInfo } from "../../contexts/ProjectInfoContext";
import { useFeedback } from "../../contexts/FeedbackContext";
import type { TrailRoute } from "../../../shared/trails";
import { TrailPathNames } from "../../../schemas/trail";

type TrailNodeType = "route" | "ink" | "add-path" | "form";

function getAvailablePaths(route: TrailRoute) {
  const existing = new Set(route.files.map((file) => file.name));
  return TrailPathNames.filter((name) => !existing.has(`${name}.ink`));
}

function buildTrailContentTree(routes: TrailRoute[]): MillerNode<TrailNodeType>[] {
  return routes.map((route) => ({
    id: route.name,
    name: route.name,
    type: "route",
    childrenTitle: "Path",
    children: [
      ...route.files.map<MillerNode<TrailNodeType>>((file) => ({
        id: file.name,
        name: file.name,
        type: "ink",
        children: [{ id: "editor", name: "Ink editor", type: "form" }],
      })),
      ...(getAvailablePaths(route).length
        ? [{
            id: "add-path",
            name: "Add path",
            type: "add-path" as const,
            children: [{ id: "create-path", name: "New path", type: "form" as const }],
          }]
        : []),
    ],
  }));
}

function CreatePathForm({
  route,
  saving,
  onCreate,
}: {
  route: TrailRoute;
  saving: boolean;
  onCreate: (name: string) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  const available = getAvailablePaths(route);
  const selected = available.some((pathName) => pathName === name) ? name : "";

  return (
    <form
      className="flex flex-col gap-3 p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (selected && await onCreate(selected)) setName("");
      }}
    >
      <Select
        id="trail-path-name"
        label="Path"
        placeholder="Choose a path"
        options={available.map((pathName) => ({ value: pathName, label: pathName }))}
        value={selected}
        onChange={(event) => setName(event.target.value)}
        disabled={saving}
      />
      <Button variant="accent" type="submit" disabled={saving || !selected}>
        Create path
      </Button>
    </form>
  );
}

function TrailSaveButton({
  saving,
  disabled,
  onSave,
}: {
  saving: boolean;
  disabled: boolean;
  onSave: () => Promise<void>;
}) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }

      event.preventDefault();
      if (!event.repeat && !disabled) {
        void onSave();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [disabled, onSave]);

  return (
    <Button
      variant="accent"
      disabled={disabled}
      onClick={() => void onSave()}
      aria-keyshortcuts="Meta+S Control+S"
      title="Save (⌘S / Ctrl+S)"
    >
      {saving ? "Saving..." : "Save"}
    </Button>
  );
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
  const [creatingRoute, setCreatingRoute] = useState(false);
  const [routeName, setRouteName] = useState("");

  const routes = projectContent?.trailRoutes;
  const root = useMemo(() => buildTrailContentTree(routes ?? []), [routes]);

  const createRoute = async () => {
    clearFeedback();
    setSaving(true);
    try {
      const name = await window.rosewood.createTrailRoute(
        projectPath,
        routeName.trim() || undefined,
      );
      await loadProjectContent();
      setCreatingRoute(false);
      setRouteName("");
      showFeedback({ type: "success", message: `Route created: ${name}` });
    } catch (error) {
      showFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Unable to create route",
      });
    } finally {
      setSaving(false);
    }
  };

  const createPath = async (route: string, name: string) => {
    clearFeedback();
    setSaving(true);
    try {
      await window.rosewood.createTrailPath(projectPath, route, name);
      await loadProjectContent();
      showFeedback({ type: "success", message: `Path created: ${name}` });
      return true;
    } catch (error) {
      showFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Unable to create path",
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const renderForm = (
    node: MillerNode<TrailNodeType>,
    _selectedIds: string[],
    path: MillerNode<TrailNodeType>[],
  ) => {
    const route = routes?.find((item) => item.name === path[0]?.id);
    if (!route) return null;

    if (node.type === "add-path") {
      return (
        <CreatePathForm
          key={route.name}
          route={route}
          saving={saving || loading}
          onCreate={(name) => createPath(route.name, name)}
        />
      );
    }

    const file = route.files.find((item) => item.name === node.id);
    if (!file) return null;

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
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 w-[min(44rem,60vw)]">
        <label htmlFor="trail-ink-content" className="font-bold">
          {file.name}
        </label>
        <InkEditor
          key={key}
          id="trail-ink-content"
          label={`Ink source for ${file.name}`}
          value={draft.content}
          disabled={saving}
          onChange={(content) =>
            setDrafts((previous) => ({
              ...previous,
              [key]: { ...draft, content },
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
            <TrailSaveButton
              saving={saving}
              disabled={saving || loading || !dirty || stale}
              onSave={save}
            />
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
          <div className="flex gap-2">
            <Button
              variant="accent"
              disabled={loading || saving || !projectPath || creatingRoute}
              onClick={() => setCreatingRoute(true)}
            >
              New route
            </Button>
            <Button
              variant="light"
              disabled={loading || saving || !projectPath}
              onClick={() => void loadProjectContent()}
            >
              Reload files
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex h-full min-h-0 flex-col gap-3">
        {creatingRoute && (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void createRoute();
            }}
          >
            <div className="flex min-w-64 flex-1 flex-col gap-1">
              <label htmlFor="trail-route-name" className="font-bold">Route name</label>
              <input
                id="trail-route-name"
                className="rounded-md border-2 border-rosewood-ink bg-rosewood-surface px-3 py-2"
                placeholder="route_... (leave blank for UUID)"
                value={routeName}
                onChange={(event) => setRouteName(event.target.value)}
                disabled={saving}
                pattern={String.raw`route_[a-zA-Z0-9_\-]+`}
                autoFocus
              />
            </div>
            <Button
              type="submit"
              variant="accent"
              disabled={loading || saving || !projectPath}
            >
              Create route
            </Button>
            <Button
              variant="light"
              disabled={saving}
              onClick={() => {
                setCreatingRoute(false);
                setRouteName("");
              }}
            >
              Cancel
            </Button>
          </form>
        )}
        <div className="min-h-0 flex-1">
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
              nodeIcons={{ route: RouteIcon, ink: FileText, "add-path": Plus }}
              isFormNode={(node) => node.type === "form"}
              renderForm={renderForm}
            />
          )}
        </div>
      </div>
    </Panel>
  );
}


