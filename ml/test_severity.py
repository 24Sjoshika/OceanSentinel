import tempfile
import unittest
from pathlib import Path
from hashlib import sha256

from experiments import DATASET, DEPLOYED_MODEL, load_dataset, run_experiments
from severity_features import BANDS, severity_features


class SeverityTest(unittest.TestCase):
    def test_features_normalize_and_clip(self):
        self.assertEqual(severity_features("oil_spill", 20, -15), [0.85, 1, -1])
        self.assertEqual(severity_features("unknown", 6, 3), [0.4, 0.5, 0.5])

    def test_dataset_split_and_classes(self):
        splits = load_dataset(DATASET)
        for split, count in (("train", 1200), ("test", 400)):
            x, y = splits[split]
            self.assertEqual(len(x), count)
            self.assertEqual(set(y), set(range(len(BANDS))))

    def test_experiments_save_artifacts_and_track_baseline(self):
        with tempfile.TemporaryDirectory() as directory:
            run, summary = run_experiments(Path(directory))
            self.assertEqual(summary["rows"], {"fit": 900, "validation": 300, "test": 400})
            self.assertEqual(len(summary["candidates"]), 3)
            selected = summary["selected"]
            self.assertTrue((run / selected["artifact"]).is_file())
            self.assertEqual(sum(map(sum, selected["test"]["confusion_matrix"])), 400)
            baseline = summary["deployed_baseline"]
            self.assertGreater(baseline["test"]["balanced_accuracy"], 0.8)
            self.assertEqual(baseline["artifact_sha256"], sha256(DEPLOYED_MODEL.read_bytes()).hexdigest())
