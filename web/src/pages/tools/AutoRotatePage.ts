import "../../styles/tools/autorotate.css";
import type { ImageState, AppState } from "../../types";
import { router } from "../../router";
import { predictRotation } from "../../utils/mlModel";
import {
  calculateCropDimensions,
  downloadImage,
  downloadAsZip,
} from "../../utils/imageProcessor";

interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Extend ImageState to include crop area and individual states
interface ExtendedImageState extends ImageState {
  cropArea?: CropArea;
  isAutoRotateActive?: boolean;
  isAutoCropActive?: boolean;
}

const state: AppState & { images: ExtendedImageState[] } = {
  images: [] as ExtendedImageState[],
  currentImageIndex: 0,
  isAutoRotateEnabled: false,
  shouldCrop: false,
  applyToAll: false,
};

let isDragging = false;
let isResizing = false;
let dragStartX = 0;
let dragStartY = 0;
let resizeHandle: string | null = null;

export function renderAutoRotatePage(): void {
  const app = document.getElementById("app")!;
  app.innerHTML = `
    <div class="tool-page">
      <header class="header">
        <button class="back-button" id="back-button">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M15 18L9 12L15 6" stroke="currentColor" stroke-width="2"/>
          </svg>
          Back to Home
        </button>
        <h1>Auto-Rotate Images</h1>
      </header>
      
      <main class="tool-content">
        <div id="drop-zone" class="drop-zone">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <path d="M32 16V48M16 32H48" stroke="#4A90E2" stroke-width="3" stroke-linecap="round"/>
          </svg>
          <h3>Drop your images here</h3>
          <p>or click to browse</p>
          <input type="file" id="file-input" multiple accept="image/*" hidden />
        </div>
        
        <div id="image-workspace" class="image-workspace hidden">
          <div class="image-container">
            <canvas id="image-canvas"></canvas>
            <div id="manual-crop-overlay" class="manual-crop-overlay">
              <div class="crop-box">
                <div class="resize-handle nw"></div>
                <div class="resize-handle ne"></div>
                <div class="resize-handle sw"></div>
                <div class="resize-handle se"></div>
                <div class="resize-handle n"></div>
                <div class="resize-handle s"></div>
                <div class="resize-handle e"></div>
                <div class="resize-handle w"></div>
              </div>
            </div>
            <div id="crop-locked-message" class="crop-locked-message hidden">
              <div class="message-content">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M12 22C17.5 22 22 17.5 22 12C22 6.5 17.5 2 12 2C6.5 2 2 6.5 2 12C2 17.5 6.5 22 12 22Z" stroke="currentColor" stroke-width="2"/>
                  <path d="M12 8V12M12 16H12.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <p>Manual cropping is disabled while Auto-Crop is active. Disable Auto-Crop to adjust the crop area manually.</p>
              </div>
            </div>
          </div>
          
          <div class="controls">
            <div class="section-divider">
              <span class="section-title">Automatic</span>
            </div>
            
            <div class="control-group">
              <button id="auto-rotate-btn" class="btn-toggle">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M10 3L14 7H11V11H9V7H6L10 3Z" fill="currentColor"/>
                  <path d="M16 10C16 13.314 13.314 16 10 16C6.686 16 4 13.314 4 10" stroke="currentColor" stroke-width="1.5"/>
                </svg>
                <span id="auto-rotate-text">Auto-Rotate</span>
              </button>
            </div>
            
            <div class="control-group">
              <button id="auto-crop-btn" class="btn-toggle">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M7 3V7H3M17 7H13V3M7 17V13H3M17 13H13V17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                  <rect x="7" y="7" width="6" height="6" stroke="currentColor" stroke-width="1.5"/>
                </svg>
                <span>Auto-Crop</span>
              </button>
            </div>

            <div class="control-group" id="apply-all-group" style="display: none;">
              <button id="apply-all-btn" class="btn-apply-all" disabled>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <rect x="3" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/>
                  <rect x="11" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/>
                  <rect x="3" y="11" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/>
                  <rect x="11" y="11" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/>
                  <path d="M6 6L8 8L11.5 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span id="apply-all-text">Apply to All Images</span>
              </button>
            </div>

            <div class="section-divider">
              <span class="section-title">Manual</span>
            </div>
            
            <div class="control-group">
              <label for="rotation-slider">Rotation</label>
              <div id="slider-message" class="slider-message hidden">
                Manual rotation is disabled while Auto-Rotate is active
              </div>
              <div class="slider-container">
                <input type="range" id="rotation-slider" min="-180" max="180" value="0" step="0.1" />
                <button id="reset-rotation-btn" class="reset-btn" title="Reset rotation">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M8 2V5M8 2C5.79 2 4 3.79 4 6C4 8.21 5.79 10 8 10C10.21 10 12 8.21 12 6M8 2C10.21 2 12 3.79 12 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                    <path d="M12 6L14 4M12 6L10 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                  </svg>
                </button>
              </div>
              <span id="rotation-value">0°</span>
            </div>
            
            <div class="image-navigation" id="image-navigation" style="display: none;">
              <button id="prev-image" class="nav-btn">← Previous</button>
              <span id="image-counter">1 / 1</span>
              <button id="next-image" class="nav-btn">Next →</button>
            </div>
            
            <button id="download-btn" class="btn-success">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M10 3V13M10 13L6 9M10 13L14 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <path d="M3 17H17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              <span id="download-text">Download Image</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  `;

  setupAutoRotateHandlers();
}

function setupAutoRotateHandlers(): void {
  // Back button
  document.getElementById("back-button")?.addEventListener("click", () => {
    resetState();
    router.navigate("home");
  });

  const dropZone = document.getElementById("drop-zone")!;
  const fileInput = document.getElementById("file-input") as HTMLInputElement;
  const workspace = document.getElementById("image-workspace")!;
  const canvas = document.getElementById("image-canvas") as HTMLCanvasElement;
  const rotationSlider = document.getElementById(
    "rotation-slider"
  ) as HTMLInputElement;
  const rotationValue = document.getElementById("rotation-value")!;
  const autoRotateBtn = document.getElementById("auto-rotate-btn")!;
  const autoCropBtn = document.getElementById("auto-crop-btn")!;
  const resetRotationBtn = document.getElementById("reset-rotation-btn")!;
  const applyAllBtn = document.getElementById("apply-all-btn")!;
  const manualCropOverlay = document.getElementById("manual-crop-overlay")!;
  const sliderMessage = document.getElementById("slider-message")!;
  const cropLockedMessage = document.getElementById("crop-locked-message")!;

  dropZone.addEventListener("click", () => fileInput.click());

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("drag-over");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
  });

  dropZone.addEventListener("drop", async (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    const files = Array.from(e.dataTransfer?.files || []);
    await handleFiles(files);
  });

  fileInput.addEventListener("change", async (e) => {
    const files = Array.from((e.target as HTMLInputElement).files || []);
    await handleFiles(files);
  });

  autoRotateBtn.addEventListener("click", async () => {
    const currentImage = state.images[state.currentImageIndex];
    const isCurrentlyActive = currentImage.isAutoRotateActive;

    if (isCurrentlyActive) {
      // Deactivate auto-rotate for current image
      currentImage.isAutoRotateActive = false;
      autoRotateBtn.classList.remove("active");
      rotationSlider.disabled = false;
      sliderMessage.classList.add("hidden");
    } else {
      // Activate auto-rotate for current image
      autoRotateBtn.classList.add("active");
      autoRotateBtn.setAttribute("disabled", "true");
      rotationSlider.disabled = true;
      sliderMessage.classList.remove("hidden");

      const autoRotateText = document.getElementById("auto-rotate-text")!;
      const originalText = autoRotateText.textContent;
      autoRotateText.textContent = "Processing...";

      // Apply auto-rotate to current image
      await autoRotateImage(state.currentImageIndex);

      currentImage.isAutoRotateActive = true;
      autoRotateBtn.removeAttribute("disabled");
      autoRotateText.textContent = originalText;

      // Refresh current image display
      drawImage();
    }

    updateApplyAllButtonState();
  });

  autoCropBtn.addEventListener("click", () => {
    const currentImage = state.images[state.currentImageIndex];
    const isCurrentlyActive = currentImage.isAutoCropActive;

    if (isCurrentlyActive) {
      // Deactivate auto-crop for current image
      currentImage.isAutoCropActive = false;
      autoCropBtn.classList.remove("active");
      resetCropToFullImageForIndex(state.currentImageIndex);
      manualCropOverlay.classList.remove("locked");
      cropLockedMessage.classList.add("hidden");
    } else {
      // Activate auto-crop for current image
      currentImage.isAutoCropActive = true;
      autoCropBtn.classList.add("active");
      applyAutoCropToImage(state.currentImageIndex);
      manualCropOverlay.classList.add("locked");
    }

    updateManualCropOverlay();
    updateApplyAllButtonState();
  });

  // Apply to All Images button
  applyAllBtn.addEventListener("click", async () => {
    const btn = applyAllBtn as HTMLButtonElement;
    const btnText = document.getElementById("apply-all-text")!;
    const originalText = btnText.textContent;

    btn.setAttribute("disabled", "true");
    btnText.textContent = "Applying...";

    try {
      const currentImage = state.images[state.currentImageIndex];
      const currentRotation = currentImage.rotation;
      const currentCropArea = currentImage.cropArea;
      const isAutoRotateActive = currentImage.isAutoRotateActive;
      const isAutoCropActive = currentImage.isAutoCropActive;

      // Apply same states to all images
      for (let i = 0; i < state.images.length; i++) {
        const targetImage = state.images[i];

        // Apply auto-rotate state
        targetImage.isAutoRotateActive = isAutoRotateActive;

        // Apply auto-crop state
        targetImage.isAutoCropActive = isAutoCropActive;

        if (i !== state.currentImageIndex) {
          targetImage.rotation = currentRotation;

          // Apply crop proportionally
          if (currentCropArea) {
            const sourceImage = state.images[state.currentImageIndex];

            // Calculate crop proportions
            const xRatio = currentCropArea.x / sourceImage.originalWidth;
            const yRatio = currentCropArea.y / sourceImage.originalHeight;
            const widthRatio =
              currentCropArea.width / sourceImage.originalWidth;
            const heightRatio =
              currentCropArea.height / sourceImage.originalHeight;

            // Apply to target image
            targetImage.cropArea = {
              x: Math.round(xRatio * targetImage.originalWidth),
              y: Math.round(yRatio * targetImage.originalHeight),
              width: Math.round(widthRatio * targetImage.originalWidth),
              height: Math.round(heightRatio * targetImage.originalHeight),
            };
          }
        }
      }

      btnText.textContent = "✓ Applied Successfully";
      setTimeout(() => {
        btnText.textContent = originalText;
      }, 2000);
    } finally {
      btn.removeAttribute("disabled");
      updateApplyAllButtonState();
    }
  });

  resetRotationBtn.addEventListener("click", () => {
    state.images[state.currentImageIndex].rotation = 0;
    rotationSlider.value = "0";
    rotationValue.textContent = "0°";

    const currentImage = state.images[state.currentImageIndex];

    // Update auto-crop if enabled for this image
    if (currentImage.isAutoCropActive) {
      applyAutoCropToImage(state.currentImageIndex);
    }

    drawImage();
  });

  rotationSlider.addEventListener("input", (e) => {
    const currentImage = state.images[state.currentImageIndex];
    if (currentImage.isAutoRotateActive) return;

    const angle = parseFloat((e.target as HTMLInputElement).value);
    currentImage.rotation = angle;
    rotationValue.textContent = `${angle.toFixed(1)}°`;

    // Update auto-crop if enabled for this image
    if (currentImage.isAutoCropActive) {
      applyAutoCropToImage(state.currentImageIndex);
    }

    drawImage();
  });

  document.getElementById("prev-image")?.addEventListener("click", () => {
    if (state.currentImageIndex > 0) {
      state.currentImageIndex--;
      displayCurrentImage();
      updateSliderValue();
      updateButtonStates();
      updateManualCropOverlay();
    }
  });

  document.getElementById("next-image")?.addEventListener("click", () => {
    if (state.currentImageIndex < state.images.length - 1) {
      state.currentImageIndex++;
      displayCurrentImage();
      updateSliderValue();
      updateButtonStates();
      updateManualCropOverlay();
    }
  });

  // Manual crop interaction
  setupManualCropInteraction();

  // Download button
  document
    .getElementById("download-btn")
    ?.addEventListener("click", async () => {
      const downloadBtn = document.getElementById("download-btn")!;
      const downloadText = document.getElementById("download-text")!;
      const originalText = downloadText.textContent;

      downloadBtn.setAttribute("disabled", "true");
      downloadText.textContent = "Processing...";

      try {
        if (state.images.length === 1) {
          const image = state.images[0];
          const canvas = await processImage(image);
          const filename = `processed_${image.file.name}`;
          await downloadImage(canvas, filename);
        } else {
          const processedFiles = await Promise.all(
            state.images.map(async (image) => {
              const canvas = await processImage(image);
              const filename = `processed_${image.file.name}`;
              return { canvas, filename };
            })
          );

          const timestamp = new Date().toISOString().split("T")[0];
          await downloadAsZip(
            processedFiles,
            `processed-images-${timestamp}.zip`
          );
        }
      } finally {
        downloadBtn.removeAttribute("disabled");
        downloadText.textContent = originalText || "Download Image";
      }
    });

  function updateButtonStates(): void {
    const currentImage = state.images[state.currentImageIndex];

    // Update auto-rotate button
    if (currentImage.isAutoRotateActive) {
      autoRotateBtn.classList.add("active");
      rotationSlider.disabled = true;
      sliderMessage.classList.remove("hidden");
    } else {
      autoRotateBtn.classList.remove("active");
      rotationSlider.disabled = false;
      sliderMessage.classList.add("hidden");
    }

    // Update auto-crop button
    if (currentImage.isAutoCropActive) {
      autoCropBtn.classList.add("active");
      manualCropOverlay.classList.add("locked");
    } else {
      autoCropBtn.classList.remove("active");
      manualCropOverlay.classList.remove("locked");
      cropLockedMessage.classList.add("hidden");
    }

    updateApplyAllButtonState();
  }

  function updateApplyAllButtonState(): void {
    if (state.images.length <= 1) return;

    const currentImage = state.images[state.currentImageIndex];
    const hasActiveFeature =
      currentImage.isAutoRotateActive || currentImage.isAutoCropActive;

    if (hasActiveFeature) {
      applyAllBtn.removeAttribute("disabled");
    } else {
      applyAllBtn.setAttribute("disabled", "true");
    }
  }

  function applyAutoCropToImage(index: number): void {
    const image = state.images[index];
    if (!image) return;

    if (image.rotation === 0) {
      resetCropToFullImageForIndex(index);
      return;
    }

    const cropDims = calculateCropDimensions(
      image.originalWidth,
      image.originalHeight,
      image.rotation
    );

    image.cropArea = {
      x: cropDims.x,
      y: cropDims.y,
      width: cropDims.width,
      height: cropDims.height,
    };
  }

  function resetCropToFullImageForIndex(index: number): void {
    const image = state.images[index];
    if (!image) return;

    image.cropArea = {
      x: 0,
      y: 0,
      width: image.originalWidth,
      height: image.originalHeight,
    };
  }

  function getCurrentCropArea(): CropArea {
    const image = state.images[state.currentImageIndex];
    if (!image) {
      return { x: 0, y: 0, width: 100, height: 100 };
    }

    return (
      image.cropArea || {
        x: 0,
        y: 0,
        width: image.originalWidth,
        height: image.originalHeight,
      }
    );
  }

  function setCurrentCropArea(cropArea: CropArea): void {
    const image = state.images[state.currentImageIndex];
    if (image) {
      image.cropArea = cropArea;
    }
  }

  function updateManualCropOverlay(): void {
    const cropArea = getCurrentCropArea();

    const canvasRect = canvas.getBoundingClientRect();
    const containerRect = canvas.parentElement!.getBoundingClientRect();

    const scaleX = canvasRect.width / canvas.width;
    const scaleY = canvasRect.height / canvas.height;

    const offsetLeft =
      canvasRect.left - containerRect.left + cropArea.x * scaleX;
    const offsetTop = canvasRect.top - containerRect.top + cropArea.y * scaleY;

    const cropBox = manualCropOverlay.querySelector(".crop-box") as HTMLElement;
    if (cropBox) {
      cropBox.style.left = `${offsetLeft}px`;
      cropBox.style.top = `${offsetTop}px`;
      cropBox.style.width = `${cropArea.width * scaleX}px`;
      cropBox.style.height = `${cropArea.height * scaleY}px`;
    }
  }

  function setupManualCropInteraction(): void {
    const cropBox = manualCropOverlay.querySelector(".crop-box") as HTMLElement;

    // Handle dragging
    cropBox.addEventListener("mousedown", (e: MouseEvent) => {
      const currentImage = state.images[state.currentImageIndex];

      // Check if auto-crop is enabled for this image
      if (currentImage.isAutoCropActive) {
        cropLockedMessage.classList.remove("hidden");
        setTimeout(() => {
          cropLockedMessage.classList.add("hidden");
        }, 3000);
        e.preventDefault();
        return;
      }

      const target = e.target as HTMLElement;
      if (target.classList.contains("resize-handle")) {
        isResizing = true;
        resizeHandle =
          Array.from(target.classList).find((c) => c !== "resize-handle") ||
          null;
      } else {
        isDragging = true;
      }

      dragStartX = e.clientX;
      dragStartY = e.clientY;
      e.preventDefault();
    });

    document.addEventListener("mousemove", (e: MouseEvent) => {
      if (!isDragging && !isResizing) return;

      const cropArea = getCurrentCropArea();

      const canvasRect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / canvasRect.width;
      const scaleY = canvas.height / canvasRect.height;

      const deltaX = (e.clientX - dragStartX) * scaleX;
      const deltaY = (e.clientY - dragStartY) * scaleY;

      if (isDragging) {
        cropArea.x = Math.max(
          0,
          Math.min(canvas.width - cropArea.width, cropArea.x + deltaX)
        );
        cropArea.y = Math.max(
          0,
          Math.min(canvas.height - cropArea.height, cropArea.y + deltaY)
        );

        setCurrentCropArea(cropArea);
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        updateManualCropOverlay();
      } else if (isResizing && resizeHandle) {
        handleResize(deltaX, deltaY, resizeHandle, cropArea);
        setCurrentCropArea(cropArea);
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        updateManualCropOverlay();
      }
    });

    document.addEventListener("mouseup", () => {
      isDragging = false;
      isResizing = false;
      resizeHandle = null;
    });
  }

  function handleResize(
    deltaX: number,
    deltaY: number,
    handle: string,
    cropArea: CropArea
  ): void {
    const minSize = 50;

    switch (handle) {
      case "nw":
        const newXnw = Math.max(0, cropArea.x + deltaX);
        const newWidthnw = cropArea.width - deltaX;
        const newYnw = Math.max(0, cropArea.y + deltaY);
        const newHeightnw = cropArea.height - deltaY;

        if (newWidthnw >= minSize) {
          cropArea.x = newXnw;
          cropArea.width = newWidthnw;
        }
        if (newHeightnw >= minSize) {
          cropArea.y = newYnw;
          cropArea.height = newHeightnw;
        }
        break;

      case "ne":
        const newWidthne = Math.min(
          canvas.width - cropArea.x,
          cropArea.width + deltaX
        );
        const newYne = Math.max(0, cropArea.y + deltaY);
        const newHeightne = cropArea.height - deltaY;

        if (newWidthne >= minSize) {
          cropArea.width = newWidthne;
        }
        if (newHeightne >= minSize) {
          cropArea.y = newYne;
          cropArea.height = newHeightne;
        }
        break;

      case "sw":
        const newXsw = Math.max(0, cropArea.x + deltaX);
        const newWidthsw = cropArea.width - deltaX;
        const newHeightsw = Math.min(
          canvas.height - cropArea.y,
          cropArea.height + deltaY
        );

        if (newWidthsw >= minSize) {
          cropArea.x = newXsw;
          cropArea.width = newWidthsw;
        }
        if (newHeightsw >= minSize) {
          cropArea.height = newHeightsw;
        }
        break;

      case "se":
        const newWidthse = Math.min(
          canvas.width - cropArea.x,
          cropArea.width + deltaX
        );
        const newHeightse = Math.min(
          canvas.height - cropArea.y,
          cropArea.height + deltaY
        );

        if (newWidthse >= minSize) {
          cropArea.width = newWidthse;
        }
        if (newHeightse >= minSize) {
          cropArea.height = newHeightse;
        }
        break;

      case "n":
        const newYn = Math.max(0, cropArea.y + deltaY);
        const newHeightn = cropArea.height - deltaY;
        if (newHeightn >= minSize) {
          cropArea.y = newYn;
          cropArea.height = newHeightn;
        }
        break;

      case "s":
        const newHeights = Math.min(
          canvas.height - cropArea.y,
          cropArea.height + deltaY
        );
        if (newHeights >= minSize) {
          cropArea.height = newHeights;
        }
        break;

      case "e":
        const newWidthe = Math.min(
          canvas.width - cropArea.x,
          cropArea.width + deltaX
        );
        if (newWidthe >= minSize) {
          cropArea.width = newWidthe;
        }
        break;

      case "w":
        const newXw = Math.max(0, cropArea.x + deltaX);
        const newWidthw = cropArea.width - deltaX;
        if (newWidthw >= minSize) {
          cropArea.x = newXw;
          cropArea.width = newWidthw;
        }
        break;
    }
  }

  async function processImage(
    image: ExtendedImageState
  ): Promise<HTMLCanvasElement> {
    const img = new Image();
    img.src = image.url;
    await new Promise((resolve) => {
      img.onload = resolve;
    });

    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d")!;

    // First apply rotation
    tempCanvas.width = image.originalWidth;
    tempCanvas.height = image.originalHeight;

    tempCtx.fillStyle = "#ffffff";
    tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

    if (image.rotation !== 0) {
      tempCtx.save();
      tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
      tempCtx.rotate((image.rotation * Math.PI) / 180);
      tempCtx.drawImage(img, -img.width / 2, -img.height / 2);
      tempCtx.restore();
    } else {
      tempCtx.drawImage(img, 0, 0);
    }

    // Then apply cropping using the image's own crop area
    const cropArea = image.cropArea || {
      x: 0,
      y: 0,
      width: tempCanvas.width,
      height: tempCanvas.height,
    };

    if (
      cropArea.x !== 0 ||
      cropArea.y !== 0 ||
      cropArea.width !== tempCanvas.width ||
      cropArea.height !== tempCanvas.height
    ) {
      const finalCanvas = document.createElement("canvas");
      const finalCtx = finalCanvas.getContext("2d")!;

      finalCanvas.width = cropArea.width;
      finalCanvas.height = cropArea.height;

      finalCtx.drawImage(
        tempCanvas,
        cropArea.x,
        cropArea.y,
        cropArea.width,
        cropArea.height,
        0,
        0,
        cropArea.width,
        cropArea.height
      );

      return finalCanvas;
    }

    return tempCanvas;
  }

  async function handleFiles(files: File[]): Promise<void> {
    if (files.length === 0) return;

    state.images = await Promise.all(
      files.map(async (file) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.src = url;
        await new Promise((resolve) => {
          img.onload = resolve;
        });

        return {
          file,
          url,
          rotation: 0,
          autoRotation: null,
          originalWidth: img.width,
          originalHeight: img.height,
          cropArea: {
            x: 0,
            y: 0,
            width: img.width,
            height: img.height,
          },
          isAutoRotateActive: false,
          isAutoCropActive: false,
        } as ExtendedImageState;
      })
    );

    state.currentImageIndex = 0;
    dropZone.classList.add("hidden");
    workspace.classList.remove("hidden");

    if (state.images.length > 1) {
      document.getElementById("apply-all-group")!.style.display = "block";
      document.getElementById("image-navigation")!.style.display = "flex";

      const downloadText = document.getElementById("download-text")!;
      downloadText.textContent = `Download All (${state.images.length} images as ZIP)`;
    } else {
      const downloadText = document.getElementById("download-text")!;
      downloadText.textContent = "Download Image";
    }

    await displayCurrentImage();
    updateManualCropOverlay();
    updateButtonStates();
  }

  async function displayCurrentImage(): Promise<void> {
    const image = state.images[state.currentImageIndex];
    const img = new Image();
    img.src = image.url;

    await new Promise((resolve) => {
      img.onload = resolve;
    });

    canvas.width = image.originalWidth;
    canvas.height = image.originalHeight;

    drawImage();
    updateImageCounter();
  }

  function drawImage(): void {
    const image = state.images[state.currentImageIndex];
    const ctx = canvas.getContext("2d")!;
    const img = new Image();
    img.src = image.url;

    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((image.rotation * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();

      updateManualCropOverlay();
    };
  }

  async function autoRotateImage(index: number): Promise<void> {
    const image = state.images[index];
    const img = new Image();
    img.src = image.url;

    await new Promise((resolve) => {
      img.onload = resolve;
    });

    const angle = await predictRotation(img);
    image.autoRotation = angle;
    image.rotation = angle;

    // Update auto-crop if enabled for this image
    if (image.isAutoCropActive) {
      applyAutoCropToImage(index);
    }

    if (index === state.currentImageIndex) {
      updateSliderValue();
      drawImage();
    }
  }

  function updateSliderValue(): void {
    const rotation = state.images[state.currentImageIndex].rotation;
    rotationSlider.value = rotation.toString();
    rotationValue.textContent = `${rotation.toFixed(1)}°`;
  }

  function updateImageCounter(): void {
    const counter = document.getElementById("image-counter");
    if (counter && state.images.length > 1) {
      counter.textContent = `${state.currentImageIndex + 1} / ${
        state.images.length
      }`;
    }
  }
}

function resetState(): void {
  state.images.forEach((img) => URL.revokeObjectURL(img.url));
  state.images = [];
  state.currentImageIndex = 0;
  state.isAutoRotateEnabled = false;
  state.shouldCrop = false;
  state.applyToAll = false;
}
