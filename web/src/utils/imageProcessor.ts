import JSZip from "jszip";

export function calculateCropDimensions(
  canvasWidth: number,
  canvasHeight: number,
  rotationDegrees: number
): { x: number; y: number; width: number; height: number } {
  const angleRad = Math.abs(rotationDegrees) * (Math.PI / 180);

  if (angleRad === 0) {
    return { x: 0, y: 0, width: canvasWidth, height: canvasHeight };
  }

  const w = canvasWidth;
  const h = canvasHeight;

  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);

  const nW = w * Math.abs(cosA) + h * Math.abs(sinA);
  const nH = h * Math.abs(cosA) + w * Math.abs(sinA);

  const scale = Math.min(w / nW, h / nH);

  const cropW = w * scale;
  const cropH = h * scale;

  const offsetX = (w - cropW) / 2;
  const offsetY = (h - cropH) / 2;

  return {
    x: offsetX,
    y: offsetY,
    width: cropW,
    height: cropH,
  };
}

export function rotateAndCropImage(
  sourceCanvas: HTMLCanvasElement,
  rotation: number,
  shouldCrop: boolean
): HTMLCanvasElement {
  const angle = (rotation * Math.PI) / 180;

  const tempCanvas = document.createElement("canvas");
  const tempCtx = tempCanvas.getContext("2d")!;

  if (!shouldCrop || rotation === 0) {
    tempCanvas.width = sourceCanvas.width;
    tempCanvas.height = sourceCanvas.height;

    tempCtx.fillStyle = "#ffffff";
    tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

    tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
    tempCtx.rotate(angle);
    tempCtx.drawImage(
      sourceCanvas,
      -sourceCanvas.width / 2,
      -sourceCanvas.height / 2
    );

    return tempCanvas;
  }

  const cropDims = calculateCropDimensions(
    sourceCanvas.width,
    sourceCanvas.height,
    rotation
  );

  tempCanvas.width = cropDims.width;
  tempCanvas.height = cropDims.height;

  tempCtx.fillStyle = "#ffffff";
  tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

  tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
  tempCtx.rotate(angle);
  tempCtx.drawImage(
    sourceCanvas,
    -sourceCanvas.width / 2,
    -sourceCanvas.height / 2
  );

  return tempCanvas;
}

export async function downloadImage(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve();
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = filename;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
      resolve();
    }, "image/png");
  });
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string = "image/png"
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to convert canvas to blob"));
      }
    }, type);
  });
}

export async function downloadAsZip(
  files: { canvas: HTMLCanvasElement; filename: string }[],
  zipFilename: string = "processed-images.zip"
): Promise<void> {
  const zip = new JSZip();

  // Add all images to the zip
  for (const { canvas, filename } of files) {
    const blob = await canvasToBlob(canvas, "image/png");
    zip.file(filename, blob);
  }

  // Generate the zip file
  const zipBlob = await zip.generateAsync({ type: "blob" });

  // Download the zip
  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement("a");
  link.download = zipFilename;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}
