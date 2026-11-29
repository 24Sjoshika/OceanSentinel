import model from "../models/image.json";

type Layer = (typeof model.layers)[number];

function convolveAndPool(
  pixels: Float32Array,
  channels: number,
  size: number,
  layer: Layer,
  pool: number,
) {
  const grid = size / pool;
  const result = new Float32Array(layer.output * grid * grid);
  for (let output = 0; output < layer.output; output++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let value = layer.bias[output]!;
        for (let channel = 0; channel < channels; channel++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const yy = y + dy;
              const xx = x + dx;
              if (yy < 0 || yy >= size || xx < 0 || xx >= size) continue;
              const weight = ((output * channels + channel) * 3 + dy + 1) * 3 + dx + 1;
              value += pixels[(channel * size + yy) * size + xx]! * layer.weights[weight]!;
            }
          }
        }
        const index = (output * grid + Math.floor(y / pool)) * grid + Math.floor(x / pool);
        result[index] = Math.max(result[index]!, value);
      }
    }
  }
  return result;
}

export function imageLogits(input: Float32Array) {
  const [first, second, dense] = model.layers;
  const stageOne = convolveAndPool(input, 3, model.size, first!, 2);
  const features = convolveAndPool(stageOne, first!.output, model.size / 2, second!, 4);
  return dense!.bias.map((bias, output) =>
    features.reduce(
      (sum, value, index) => sum + value * dense!.weights[output * features.length + index]!,
      bias,
    ),
  );
}

export async function classifyImage(source: string | Blob) {
  let blob: Blob;
  if (typeof source === "string") {
    const response = await fetch(source);
    if (!response.ok) throw new Error("Could not retrieve the photo.");
    blob = await response.blob();
  } else {
    blob = source;
  }

  const bitmap = await createImageBitmap(blob);
  const size = model.size;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Image analysis is unavailable in this browser.");
  }
  const scale = size / Math.max(bitmap.width, bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  context.fillStyle = "#000";
  context.fillRect(0, 0, size, size);
  try {
    context.drawImage(
      bitmap, Math.floor((size - width) / 2), Math.floor((size - height) / 2), width, height,
    );
  } finally {
    bitmap.close();
  }

  const rgba = context.getImageData(0, 0, size, size).data;
  const input = new Float32Array(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    for (let channel = 0; channel < 3; channel++) {
      input[channel * size * size + i] = rgba[i * 4 + channel]! / 255;
    }
  }
  const logits = imageLogits(input);
  const maximum = Math.max(...logits);
  const best = logits.indexOf(maximum);
  const score = 1 / logits.reduce((total, value) => total + Math.exp(value - maximum), 0);

  return {
    label: score >= model.minimumScore ? model.labels[best]! : null,
    score,
    dataset: model.dataset,
  };
}
