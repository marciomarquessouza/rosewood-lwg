import { DayLessonContent, DaysContent } from "../schemas/day";
import { Language } from "../schemas/language";
import { LessonBase, LessonContentOptions } from "../schemas/lesson";
import { Level } from "../schemas/level";
import { DayLessonLocales, LocaleContentOptions } from "../schemas/locales";
import { ProjectContent, ProjectOptions } from "../schemas/project";
import { ProjectContentLines, ProjectInfo } from "./project";
import type { GameDesignDocument, GameDesignCategory } from "./gameDesign";
import type { CharacterProfile } from "../schemas/characterProfile";
import { AppSettings } from "./settings";

export type PushResponseType = "empty-tree" | "pushed";

export interface Rosewood {
  // api
  getAppVersion(): Promise<string>;
  selectProjectDirectory(): Promise<string | null>;

  // settings
  getSettings(): Promise<AppSettings>;
  updateSettings(updates: Partial<AppSettings>): Promise<AppSettings>;

  // projects
  openProject(path: string): Promise<ProjectInfo>;
  getProjectContent(path: string): Promise<ProjectContentLines>;
  saveProjectContent(path: string, content: ProjectContent): Promise<void>;
  pullProjectContent(path: string): Promise<string>;
  generateProjectImporters(path: string): Promise<void>;
  pushProjectContent(path: string): Promise<PushResponseType>;
  deleteProjectContent(
    path: string,
    language: Language,
    level: Level,
  ): Promise<void>;

  // trails
  createTrailRoute(projectPath: string, name?: string): Promise<string>;
  createTrailPath(projectPath: string, route: string, name: string): Promise<void>;
  saveTrailFile(
    projectPath: string,
    route: string,
    filename: string,
    content: string,
    originalContent: string,
  ): Promise<void>;

  // game design
  saveGameDesignDocument(path: string, document: GameDesignDocument, isUpdate: boolean): Promise<void>;
  deleteGameDesignDocument(path: string, category: GameDesignCategory, slug: string): Promise<void>;


  // characters
  saveCharacter(
    path: string,
    character: CharacterProfile,
    isUpdate: boolean,
  ): Promise<void>;

  // days
  getDaysContent(path: string, options: ProjectOptions): Promise<DaysContent>;
  createDayContent(
    path: string,
    options: ProjectOptions,
    content: DayLessonContent,
  ): Promise<void>;
  updateDayContent(
    path: string,
    options: ProjectOptions,
    content: DayLessonContent,
  ): Promise<void>;
  deleteDayContent(
    targetPath: string,
    options: ProjectOptions,
    dayDirectory: string,
  ): Promise<void>;

  // lesson
  updateLessonContent(
    targetPath: string,
    options: LessonContentOptions,
    lessonBase: LessonBase,
  ): Promise<void>;
  updateEntryDetails(
    projectPath: string,
    options: LocaleContentOptions,
    lesson: LessonBase,
    localized: DayLessonLocales,
  ): Promise<void>;
  generateAudio(
    targetPath: string,
    options: LessonContentOptions,
    target: string,
    example?: import("../main/services/lessons/generateAudio").ExampleAudioIdentity,
  ): Promise<{ path: string }>;
  loadAudio(
    targetPath: string,
    audioPath: string,
  ): Promise<Buffer<ArrayBuffer>>;

  // locales
  updateLocaleContent(
    targetPath: string,
    options: LocaleContentOptions,
    content: DayLessonLocales,
  ): Promise<void>;
}


