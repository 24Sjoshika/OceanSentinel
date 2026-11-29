"""Reproduce OceanSentinel's prototype models and synthetic severity dataset."""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, confusion_matrix
import torch
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "src/lib/models"
SIZE = 32
HAZARDS = {
    "oil_spill": 0.85, "plastic_pollution": 0.45, "high_waves": 0.80,
    "coastal_flooding": 0.80, "dead_marine_life": 0.60,
    "coastal_erosion": 0.50, "other": 0.40,
}
BANDS = ["low", "moderate", "high", "critical"]
LABELS = [*HAZARDS, "no_visible_hazard"]


def write_model(name, model):
    (MODELS / f"{name}.json").write_text(
        json.dumps(model, separators=(",", ":")) + "\n", encoding="utf-8"
    )


def train_severity():
    rng = np.random.default_rng(2026)
    rows, features, labels = [], [], []
    for split, size in [("train", 1200), ("test", 400)]:
        for _ in range(size):
            hazard = rng.choice(list(HAZARDS))
            count = int(rng.integers(1, 21))
            growth = int(rng.integers(-min(6, count), min(6, count) + 1))
            weight = HAZARDS[hazard]
            volume = min(count, 12) / 12
            recent = max(-6, min(growth, 6)) / 6
            impact = 0.44 * weight + 0.44 * volume + 0.20 * recent
            impact += rng.normal(0, 0.045)
            grade = int(np.searchsorted([0.29, 0.48, 0.67], impact, side="right"))
            rows.append((split, hazard, count, growth, BANDS[grade]))
            features.append([weight, volume, recent])
            labels.append(grade)

    with (ROOT / "ml/severity.csv").open("w", newline="", encoding="utf-8") as output:
        writer = csv.writer(output, lineterminator="\n")
        writer.writerow(["split", "hazard_type", "report_count", "five_minute_growth", "severity"])
        writer.writerows(rows)

    model = LogisticRegression(max_iter=1000, class_weight="balanced")
    model.fit(features[:1200], labels[:1200])
    predictions = model.predict(features[1200:])
    print("Severity balanced accuracy:", balanced_accuracy_score(labels[1200:], predictions))
    print(confusion_matrix(labels[1200:], predictions))
    write_model("severity", {
        "bands": BANDS, "hazardWeights": HAZARDS, "reportCap": 12, "growthCap": 6,
        "weights": model.coef_.round(7).tolist(), "bias": model.intercept_.round(7).tolist(),
    })


def synthetic_image(label, rng):
    """Generate stylized coastal scenes with varied placement, palette, and noise."""
    sea = np.array([38, 105, 137]) + rng.integers(-22, 23, 3)
    sand = tuple((np.array([174, 153, 112]) + rng.integers(-22, 23, 3)).tolist())
    image = Image.new("RGB", (64, 64), tuple(sea.tolist()))
    draw = ImageDraw.Draw(image)
    shore = int(rng.integers(36, 52))
    draw.polygon([(0, shore), (64, shore - 8), (64, 64), (0, 64)], fill=sand)
    x, y = (int(i) for i in rng.integers([12, 9], [44, 28]))
    if label == "oil_spill":
        for dx, dy in [(0, 0), (7, 2), (-5, 3)]:
            draw.ellipse((x + dx - 7, y + dy - 4, x + dx + 10, y + dy + 5), fill=(27, 28, 32))
    elif label == "plastic_pollution":
        for _ in range(24):
            px, py = (int(i) for i in rng.integers([3, shore - 12], [58, 61]))
            color = [(231, 95, 47), (219, 219, 208), (23, 153, 72)][int(rng.integers(3))]
            draw.rectangle((px, py, px + 4, py + 3), fill=color)
    elif label == "high_waves":
        for offset in (0, 8, 16):
            points = [(px, y + offset + int(3 * np.sin(px / 8 + x))) for px in range(64)]
            draw.line(points, fill=(220, 237, 231), width=3)
    elif label == "coastal_flooding":
        draw.rectangle((0, shore - 4, 63, 63), fill=(108, 107, 77))
        for px in (x - 7, x + 6, x + 19):
            draw.rectangle((px, shore + 1, px + 7, shore + 13), fill=(198, 187, 162))
            draw.polygon([(px - 2, shore + 2), (px + 4, shore - 3), (px + 9, shore + 2)],
                         fill=(124, 60, 43))
    elif label == "dead_marine_life":
        for px in (x - 9, x + 4, x + 17):
            py = shore + int(rng.integers(1, 7))
            draw.ellipse((px, py, px + 8, py + 4), fill=(224, 229, 212))
            draw.polygon([(px, py + 2), (px - 3, py), (px - 3, py + 4)], fill=(224, 229, 212))
    elif label == "coastal_erosion":
        ridge = [(px, shore + int(rng.integers(-4, 5))) for px in range(0, 65, 4)]
        draw.polygon(ridge + [(64, 64), (0, 64)], fill=(109, 73, 49))
        draw.line(ridge, fill=(221, 202, 158), width=2)
    elif label == "other":
        draw.polygon([(x - 5, y + 5), (x + 19, y + 5), (x + 12, y + 11), (x, y + 11)],
                     fill=(139, 55, 44))
        draw.line((x + 6, y + 5, x + 6, y - 8), fill=(225, 217, 193), width=3)

    pixels = np.asarray(image, dtype=np.float32)
    pixels += rng.integers(-13, 14)
    pixels += rng.normal(0, 9, pixels.shape)
    result = Image.fromarray(np.uint8(np.clip(pixels, 0, 255)))
    return ImageOps.mirror(result) if rng.integers(2) else result


def image_data(directory, split, seed, count):
    rng = np.random.default_rng(seed)
    images, labels = [], []
    for index, label in enumerate(LABELS):
        if directory:
            folder = directory / split / label
            paths = sorted(p for p in folder.glob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png"})
            if not paths:
                raise ValueError(f"No training-format images in {folder}")
            for path in paths:
                with Image.open(path) as image:
                    images.append(as_input(ImageOps.exif_transpose(image)))
        else:
            images.extend(as_input(synthetic_image(label, rng)) for _ in range(count))
        labels.extend([index] * (len(images) - len(labels)))
    return torch.from_numpy(np.stack(images)), torch.tensor(labels)


def as_input(image):
    square = ImageOps.pad(image.convert("RGB"), (SIZE, SIZE), method=Image.Resampling.BILINEAR)
    return np.asarray(square, dtype=np.float32).transpose(2, 0, 1) / 255


def train_images(directory, parity):
    torch.manual_seed(2026)
    torch.set_num_threads(2)
    train_x, train_y = image_data(directory, "train", 310, 190)
    test_x, test_y = image_data(directory, "test", 613, 50)
    model = nn.Sequential(
        nn.Conv2d(3, 8, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
        nn.Conv2d(8, 12, 3, padding=1), nn.ReLU(), nn.MaxPool2d(4),
        nn.Flatten(), nn.Linear(12 * 4 * 4, len(LABELS)),
    )
    optimizer = torch.optim.Adam(model.parameters(), lr=0.005)
    counts = train_y.bincount().float()
    loss = nn.CrossEntropyLoss(weight=counts.mean() / counts)
    for _ in range(40):
        for batch in torch.randperm(len(train_y)).split(64):
            optimizer.zero_grad()
            loss(model(train_x[batch]), train_y[batch]).backward()
            optimizer.step()
    with torch.no_grad():
        logits = model(test_x)
        predictions = logits.argmax(1).tolist()
    print("Image balanced accuracy:", balanced_accuracy_score(test_y, predictions))
    print(confusion_matrix(test_y, predictions))
    layers = [
        {"output": layer.weight.shape[0], "weights": layer.weight.detach().numpy().flatten().round(6).tolist(),
         "bias": layer.bias.detach().numpy().round(6).tolist()}
        for layer in (model[0], model[3], model[7])
    ]
    for layer in layers:
        layer["weights"] = [round(weight, 6) for weight in layer["weights"]]
        layer["bias"] = [round(bias, 6) for bias in layer["bias"]]
    write_model("image", {
        "size": SIZE, "labels": LABELS, "layers": layers, "minimumScore": 0.65,
        "dataset": "labeled_photos" if directory else "synthetic_scenes",
    })
    # Cross-runtime fixture for the browser implementation.
    if parity:
        parity.write_text(json.dumps({
            "input": test_x[0].flatten().tolist(), "logits": logits[0].tolist(),
        }), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images", type=Path, help="Folder containing train/ and test/ label folders")
    parser.add_argument("--parity", type=Path, help="Optional destination for sample input and logits")
    args = parser.parse_args()
    MODELS.mkdir(parents=True, exist_ok=True)
    train_severity()
    train_images(args.images, args.parity)
