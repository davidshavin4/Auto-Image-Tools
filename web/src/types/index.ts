export interface ImageState {
  file: File;
  url: string;
  rotation: number;
  autoRotation: number | null;
  originalWidth: number;
  originalHeight: number;
}

export interface AppState {
  images: ImageState[];
  currentImageIndex: number;
  isAutoRotateEnabled: boolean;
  shouldCrop: boolean;
  applyToAll: boolean;
}

export type Route = "home" | "auto-rotate" | "blur" | "resize";

export interface Tool {
  id: string;
  name: string;
  description: string;
  route: Route;
  icon: string;
  category: "edit" | "security" | "optimize";
  available: boolean;
}
