import { contextBridge, ipcRenderer } from "electron";
import type { Rosewood } from "../shared/electron-api";

const api: Rosewood = {
  // app
  getAppVersion: () => ipcRenderer.invoke("app:get-version"),
  selectProjectDirectory: () => ipcRenderer.invoke("app:select-directory"),

  // project
  openProject: (path) => ipcRenderer.invoke("project:open", path),
  getProjectContent: (path) => ipcRenderer.invoke("project:get-content", path),
  saveProjectContent: (path, content) =>
    ipcRenderer.invoke("project:save-content", path, content),
  deleteProjectContent: (path, language, level) =>
    ipcRenderer.invoke("project:delete-content", path, language, level),
  pullProjectContent: (path) =>
    ipcRenderer.invoke("project:pull-content", path),
  generateProjectImporters: (path) =>
    ipcRenderer.invoke("project:generate-importers", path),
  pushProjectContent: (path) =>
    ipcRenderer.invoke("project:push-content", path),

  // trails
  createTrailRoute: (path, name) => ipcRenderer.invoke("trails:create-route", path, name),
  createTrailPath: (path, route, name) => ipcRenderer.invoke("trails:create-path", path, route, name),
  saveTrailFile: (path, route, filename, content, originalContent) =>
    ipcRenderer.invoke("trails:save-file", path, route, filename, content, originalContent),

  // game design
  saveGameDesignDocument: (path, document, isUpdate) => ipcRenderer.invoke("game-design:save", path, document, isUpdate),
  deleteGameDesignDocument: (path, category, slug) => ipcRenderer.invoke("game-design:delete", path, category, slug),


  // characters
  saveCharacter: (path, character, isUpdate) =>
    ipcRenderer.invoke("characters:save", path, character, isUpdate),

  // days
  getDaysContent: (path, options) =>
    ipcRenderer.invoke("days:get-content", path, options),
  createDayContent: (path, options, content) =>
    ipcRenderer.invoke("days:create-content", path, options, content),
  updateDayContent: (path, options, content) =>
    ipcRenderer.invoke("days:update-content", path, options, content),
  deleteDayContent: (path, options, dayDirectory) =>
    ipcRenderer.invoke("days:delete-content", path, options, dayDirectory),

  // lesson
  updateLessonContent: (path, options, lessonBase) =>
    ipcRenderer.invoke("lesson:update", path, options, lessonBase),
  updateEntryDetails: (path, options, lesson, localized) =>
    ipcRenderer.invoke("lesson:update-entry-details", path, options, lesson, localized),
  generateAudio: (path, options, target, example) =>
    ipcRenderer.invoke("lesson:generate-audio", path, options, target, example),
  loadAudio: (path, audioPath) =>
    ipcRenderer.invoke("lesson:load-audio", path, audioPath),

  // locales
  updateLocaleContent: (path, options, content) =>
    ipcRenderer.invoke("locales:update", path, options, content),

  // settings
  getSettings: () => ipcRenderer.invoke("settings:get"),
  updateSettings: (updates) => ipcRenderer.invoke("settings:update", updates),
};

contextBridge.exposeInMainWorld("rosewood", api);


