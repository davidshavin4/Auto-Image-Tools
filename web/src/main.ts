import "./styles/main.css";
import { initializeModel } from "./utils/mlModel";
import { router } from "./router";
import { renderHomePage } from "./pages/HomePage";
import { renderAutoRotatePage } from "./pages/tools/AutoRotatePage";
import type { Route } from "./types";

async function init() {
  // Show loading state
  const app = document.getElementById("app")!;
  app.innerHTML = `
    <div class="loading-screen">
      <div class="spinner"></div>
      <p>Initializing AI models...</p>
    </div>
  `;

  // Initialize ML model
  try {
    await initializeModel();
  } catch (error) {
    console.error("Failed to initialize model:", error);
    app.innerHTML = `
      <div class="error-screen">
        <h2>Failed to load AI models</h2>
        <p>Please refresh the page to try again.</p>
      </div>
    `;
    return;
  }

  // Setup router
  router.onRouteChange((route: Route) => {
    renderRoute(route);
  });

  // Render initial route
  renderRoute(router.getCurrentRoute());
}

function renderRoute(route: Route): void {
  switch (route) {
    case "home":
      renderHomePage();
      break;
    case "auto-rotate":
      renderAutoRotatePage();
      break;
    case "blur":
    case "resize":
      renderComingSoon(route);
      break;
    default:
      renderHomePage();
  }
}

function renderComingSoon(toolName: string): void {
  const app = document.getElementById("app")!;
  app.innerHTML = `
    <div class="coming-soon-page">
      <header class="header">
        <button class="back-button" id="back-button-cs">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M15 18L9 12L15 6" stroke="currentColor" stroke-width="2"/>
          </svg>
          Back to Home
        </button>
        <h1>${toolName.charAt(0).toUpperCase() + toolName.slice(1)}</h1>
      </header>
      <main class="main-content">
        <div class="coming-soon-content">
          <svg width="128" height="128" viewBox="0 0 128 128" fill="none">
            <circle cx="64" cy="64" r="48" stroke="#4A90E2" stroke-width="4"/>
            <path d="M64 32V64L80 80" stroke="#4A90E2" stroke-width="4" stroke-linecap="round"/>
          </svg>
          <h2>Coming Soon</h2>
          <p>This tool is currently under development and will be available soon.</p>
        </div>
      </main>
    </div>
  `;

  document.getElementById("back-button-cs")?.addEventListener("click", () => {
    router.navigate("home");
  });
}

init();
