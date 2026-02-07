export type Route = "home" | "auto-rotate" | "blur" | "resize";

export interface RouteConfig {
  path: string;
  title: string;
}

export const routes: Record<Route, RouteConfig> = {
  home: { path: "/", title: "Auto Image Tools" },
  "auto-rotate": { path: "/auto-rotate", title: "Auto-Rotate Images" },
  blur: { path: "/blur", title: "Blur Images" },
  resize: { path: "/resize", title: "Resize Images" },
};

export class Router {
  private currentRoute: Route = "home";
  private listeners: Set<(route: Route) => void> = new Set();

  constructor() {
    window.addEventListener("popstate", () => {
      this.handleRouteChange();
    });

    // Handle initial route
    this.handleRouteChange();
  }

  navigate(route: Route, pushState = true): void {
    this.currentRoute = route;
    const config = routes[route];

    if (pushState) {
      window.history.pushState({ route }, config.title, config.path);
    }

    document.title = config.title;
    this.notifyListeners();
  }

  onRouteChange(callback: (route: Route) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  getCurrentRoute(): Route {
    return this.currentRoute;
  }

  private handleRouteChange(): void {
    const path = window.location.pathname;
    const route = Object.entries(routes).find(
      ([_, config]) => config.path === path
    )?.[0] as Route | undefined;

    if (route) {
      this.navigate(route, false);
    } else {
      this.navigate("home", false);
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.currentRoute));
  }
}

export const router = new Router();
