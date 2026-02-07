import "../styles/home.css";
import type { Tool, Route } from "../types";
import { router } from "../router";

const tools: Tool[] = [
  {
    id: "auto-rotate",
    name: "Auto-Rotate Images",
    description: "Automatically detect and correct image orientation using AI",
    route: "auto-rotate",
    icon: "rotate",
    category: "edit",
    available: true,
  },
  {
    id: "blur",
    name: "Blur Images",
    description: "Apply blur effects to your images",
    route: "blur",
    category: "edit",
    icon: "blur",
    available: false,
  },
  {
    id: "resize",
    name: "Resize Images",
    description: "Change image dimensions while maintaining quality",
    route: "resize",
    category: "optimize",
    icon: "resize",
    available: false,
  },
];

export function renderHomePage(): void {
  const app = document.getElementById("app")!;
  app.innerHTML = `
    <div class="home-page">
      <header class="header">
        <div class="logo" id="logo-link">
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="8" fill="#4A90E2"/>
            <path d="M20 10L28 20L20 30L12 20L20 10Z" fill="white"/>
          </svg>
          <h1>Auto Image Tools</h1>
        </div>
      </header>
      
      <main class="main-content">
        <div class="hero">
          <h2>Professional Image Processing</h2>
          <p>Powerful AI-driven tools to edit and enhance your images</p>
        </div>
        
        <div class="category-tabs">
          <button class="tab active" data-category="all">All Tools</button>
          <button class="tab" data-category="edit">Edit</button>
          <button class="tab" data-category="optimize">Optimize</button>
          <button class="tab" data-category="security">Security</button>
        </div>
        
        <div class="tools-grid" id="tools-grid">
          ${renderToolCards(tools)}
        </div>
      </main>
    </div>
  `;

  setupEventListeners();
}

function renderToolCards(toolsToRender: Tool[]): string {
  if (toolsToRender.length === 0) {
    return `
      <div class="empty-state">
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="24" stroke="#ccc" stroke-width="2"/>
          <path d="M32 24V40M24 32H40" stroke="#ccc" stroke-width="2"/>
        </svg>
        <p>No tools available in this category yet</p>
      </div>
    `;
  }

  return toolsToRender
    .map(
      (tool) => `
    <div class="tool-card ${!tool.available ? "disabled" : ""}" data-tool="${
        tool.id
      }">
      <div class="tool-icon">
        ${getToolIcon(tool.icon)}
      </div>
      <h3>${tool.name}</h3>
      <p>${tool.description}</p>
      ${
        !tool.available
          ? '<span class="coming-soon-badge">Coming Soon</span>'
          : ""
      }
    </div>
  `
    )
    .join("");
}

function getToolIcon(iconName: string): string {
  const icons: Record<string, string> = {
    rotate: `
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <path d="M24 8L32 16H28V24H20V16H16L24 8Z" fill="#4A90E2"/>
        <path d="M38 24C38 31.732 31.732 38 24 38C16.268 38 10 31.732 10 24" stroke="#4A90E2" stroke-width="2"/>
      </svg>
    `,
    blur: `
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="12" fill="#4A90E2" opacity="0.3"/>
        <circle cx="24" cy="24" r="8" fill="#4A90E2" opacity="0.5"/>
        <circle cx="24" cy="24" r="4" fill="#4A90E2"/>
      </svg>
    `,
    resize: `
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <rect x="12" y="12" width="24" height="24" stroke="#4A90E2" stroke-width="2"/>
        <path d="M36 12L36 36M12 36L36 36" stroke="#4A90E2" stroke-width="2" stroke-dasharray="2 2"/>
      </svg>
    `,
  };

  return icons[iconName] || icons.rotate;
}

function setupEventListeners(): void {
  // Logo click - navigate home
  document.getElementById("logo-link")?.addEventListener("click", () => {
    router.navigate("home");
  });

  // Tool card clicks
  document.querySelectorAll(".tool-card:not(.disabled)").forEach((card) => {
    card.addEventListener("click", () => {
      const toolId = (card as HTMLElement).dataset.tool;
      const tool = tools.find((t) => t.id === toolId);
      if (tool && tool.available) {
        router.navigate(tool.route);
      }
    });
  });

  // Category tabs
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", (e) => {
      const category = (e.target as HTMLElement).dataset.category;
      document
        .querySelectorAll(".tab")
        .forEach((t) => t.classList.remove("active"));
      (e.target as HTMLElement).classList.add("active");

      filterTools(category as string);
    });
  });
}

function filterTools(category: string): void {
  const toolsGrid = document.getElementById("tools-grid")!;

  let filteredTools = tools;
  if (category !== "all") {
    filteredTools = tools.filter((tool) => tool.category === category);
  }

  toolsGrid.innerHTML = renderToolCards(filteredTools);

  // Re-attach event listeners for tool cards
  document.querySelectorAll(".tool-card:not(.disabled)").forEach((card) => {
    card.addEventListener("click", () => {
      const toolId = (card as HTMLElement).dataset.tool;
      const tool = tools.find((t) => t.id === toolId);
      if (tool && tool.available) {
        router.navigate(tool.route);
      }
    });
  });
}
