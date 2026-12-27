import { saveGameDesignDocument, deleteGameDesignDocument } from "../services/gameDesign";
import type { GameDesignCategory, GameDesignDocument } from "../../shared/gameDesign";
import { createTrailRoute, createTrailPath, saveTrailFile } from "../services/trails";
import { ipcMain } from "electron";
import { projectServices } from "../services/project";
import { ProjectContent } from "../../schemas/project";
import { Language } from "../../schemas/language";
import { saveCharacter } from "../services/characters";
import type { CharacterProfile } from "../../schemas/characterProfile";
import { Level } from "../../schemas/level";

export function registerProjectHandlers() {
  ipcMain.handle("trails:create-route", (_, projectPath: string, name?: string) =>
    createTrailRoute(projectPath, name),
  );
  ipcMain.handle("trails:create-path", (_, projectPath: string, route: string, name: string) =>
    createTrailPath(projectPath, route, name),
  );
  ipcMain.handle(
    "trails:save-file",
    (_, projectPath: string, route: string, filename: string, content: string, originalContent: string) =>
      saveTrailFile(projectPath, route, filename, content, originalContent),
  );
  ipcMain.handle("game-design:save", (_, projectPath: string, document: GameDesignDocument, isUpdate: boolean) => saveGameDesignDocument(projectPath, document, isUpdate));
  ipcMain.handle("game-design:delete", (_, projectPath: string, category: GameDesignCategory, slug: string) => deleteGameDesignDocument(projectPath, category, slug));
  ipcMain.handle("characters:save", async (_, projectPath: string, character: CharacterProfile, isUpdate: boolean) => {
    return saveCharacter(projectPath, character, isUpdate);
  });

  ipcMain.handle("project:open", async (_, projectPath: string) => {
    return projectServices.openProject(projectPath);
  });

  ipcMain.handle("project:get-content", async (_, projectPath: string) => {
    return projectServices.getProjectContent(projectPath);
  });

  ipcMain.handle(
    "project:save-content",
    async (_, targetPath: string, content: ProjectContent) => {
      return projectServices.saveProjectContent(targetPath, content);
    },
  );

  ipcMain.handle(
    "project:delete-content",
    async (_, targetPath: string, language: Language, level: Level) => {
      return projectServices.deleteProjectContent(targetPath, language, level);
    },
  );

  ipcMain.handle("project:pull-content", async (_, targetPath: string) => {
    return projectServices.pullProjectContent(targetPath);
  });

  ipcMain.handle(
    "project:generate-importers",
    async (_, targetPath: string) => {
      return projectServices.generateImporters(targetPath);
    },
  );

  ipcMain.handle("project:push-content", async (_, targetPath: string) => {
    return projectServices.pushProjectContent(targetPath);
  });
}


