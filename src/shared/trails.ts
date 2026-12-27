export interface TrailFile {
  name: string;
  content: string;
}

export interface TrailRoute {
  name: string;
  files: TrailFile[];
}
