import * as ort from "onnxruntime-web";

// Force the path to the root where our plugin copies the files
ort.env.wasm.wasmPaths = "/";

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

let session: ort.InferenceSession | null = null;

export async function initializeModel(): Promise<ort.InferenceSession> {
  if (!session) {
    session = await ort.InferenceSession.create("/image_rotator.onnx", {
      executionProviders: ["webgpu", "wasm"],
    });
  }
  return session;
}

export async function predictRotation(img: HTMLImageElement): Promise<number> {
  if (!session) {
    throw new Error("Model not initialized. Call initializeModel() first.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = 224;
  canvas.height = 224;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, 224, 224);

  const imageData = ctx.getImageData(0, 0, 224, 224).data;
  const floatData = new Float32Array(3 * 224 * 224);

  // PyTorch NCHW Format + Normalization
  for (let i = 0; i < 224 * 224; i++) {
    floatData[i] = (imageData[i * 4] / 255 - MEAN[0]) / STD[0]; // R
    floatData[i + 224 * 224] = (imageData[i * 4 + 1] / 255 - MEAN[1]) / STD[1]; // G
    floatData[i + 2 * 224 * 224] =
      (imageData[i * 4 + 2] / 255 - MEAN[2]) / STD[2]; // B
  }

  const inputTensor = new ort.Tensor("float32", floatData, [1, 3, 224, 224]);

  const output = await session.run({ input: inputTensor });

  const outputData = output[Object.keys(output)[0]].data as Float32Array;

  // CSS rotate() is clockwise for positive values
  // PIL rotate() is counter-clockwise for positive values
  // Python uses -angle, so we use +angle to match the behavior
  return outputData[0];
}

export function getSession(): ort.InferenceSession | null {
  return session;
}
