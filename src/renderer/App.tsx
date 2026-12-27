import { HashRouter, Route, Routes } from "react-router-dom";

import { DaysContentProvider } from "./contexts/DaysContentContext";
import { FeedbackProvider } from "./contexts/FeedbackContext";
import { ProjectContentProvider } from "./contexts/ProjectContentContext";
import { ProjectInfoProvider } from "./contexts/ProjectInfoContext";

import { Dashboard } from "./features/Dashboard";
import { DayForm } from "./features/Days/DayForm";
import { DayList } from "./features/Days/DayList";
import { CharacterForm } from "./features/Characters/CharacterForm";
import { CharactersDashboard } from "./features/Characters/CharactersDashboard";
import { ProjectForm } from "./features/Projects/ProjectForm";

import { AppLayout } from "./layouts/AppLayout";
import { ProjectLayout } from "./layouts/ProjectLayout";
import { LessonForm } from "./features/Lesson/LessonForm";
import { TrailRoutesForm } from "./features/Trails/TrailRoutesForm";
import { DialoguesForm } from "./features/Dialogues/DialoguesForm";
import { GameDesignPage } from "./features/GameDesign/GameDesignPage";
import { ProjectDashboard } from "./features/Projects/ProjectDashboard";

export function App() {
  return (
    <HashRouter>
      <FeedbackProvider>
        <ProjectInfoProvider>
          <ProjectContentProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route element={<ProjectLayout />}>
                  <Route index element={<Dashboard />} />

                  <Route path="game-design" element={<GameDesignPage />} />
                  <Route
                    path="game-design/:category/:slug"
                    element={<GameDesignPage />}
                  />
                  <Route path="characters" element={<CharactersDashboard />} />
                  <Route path="characters/new" element={<CharacterForm />} />
                  <Route
                    path="characters/:characterId"
                    element={<CharacterForm />}
                  />

                  <Route path="project" element={<ProjectDashboard />} />
                  <Route path="project/new" element={<ProjectForm />} />

                  <Route
                    path="project/language/:language"
                    element={<ProjectDashboard />}
                  />

                  <Route path="project/:language" element={<ProjectForm />} />

                  <Route
                    path="project/:language/:level"
                    element={<ProjectForm />}
                  />

                  <Route element={<DaysContentProvider />}>
                    <Route
                      path="project/:language/:level/days"
                      element={<DayList />}
                    />

                    <Route
                      path="project/:language/:level/days/:day"
                      element={<DayForm />}
                    />

                    <Route
                      path="project/:language/:level/days/:day/lesson"
                      element={<LessonForm />}
                    />

                    <Route
                      path="project/:language/:level/days/:day/dialogues"
                      element={<DialoguesForm />}
                    />
                  </Route>
                  <Route path="trails" element={<TrailRoutesForm />} />
                  <Route path="trails/routes" element={<TrailRoutesForm />} />
                </Route>
              </Route>
            </Routes>
          </ProjectContentProvider>
        </ProjectInfoProvider>
      </FeedbackProvider>
    </HashRouter>
  );
}

