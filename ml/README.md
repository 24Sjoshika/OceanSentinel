# OceanSentinel model training

The checked-in model files let the application run inference with its existing
JavaScript runtime. Python is needed for retraining. Run from the repository
root with Python 3.11.

```sh
python -m pip install -r ml/requirements.txt
python ml/train.py
```

## Severity dataset

[severity.csv](severity.csv) contains 1,600 generated incidents with hazard type,
report count, change between consecutive five-minute windows and a severity band.
There are 1,200 training rows and 400 held-out rows. Labels are assigned from a
weighted impact rubric with simulated noise. Multinomial logistic regression
achieved **84.4% balanced accuracy** on the held-out rows. The class order in the
printed confusion matrix is low, moderate, high, critical.

## Photo classifier

The trainer generates 1,520 labeled training scenes and 400 held-out scenes from
a separate generator seed. A two-layer convolutional network with ReLU and max
pooling achieved **99.5% balanced accuracy** on those generated scenes. It exports
its weights as JSON for browser inference. The browser predicts oil spill,
plastic pollution, high waves, coastal flooding, dead marine life, coastal
erosion, other hazard or no visible hazard. Scores below the configured softmax
cutoff return **Uncertain**. A model score is an uncalibrated ranking signal.

To train on real, labeled JPG or PNG images, create both `train` and `test`
folders under a dataset directory. Give each split these eight subdirectories:

```text
oil_spill
plastic_pollution
high_waves
coastal_flooding
dead_marine_life
coastal_erosion
other
no_visible_hazard
```

Keep photographs of the same event in the same split. Include ordinary coastal
scenes and non-coastal distractors in `no_visible_hazard`. Use `other` for
labeled hazards outside the six named categories. Train and evaluate with:

```sh
python ml/train.py --images path/to/dataset
```

The script prints balanced accuracy and confusion matrices and updates the
bundled model files. Review per-class results on representative photographs
before using a new model in the app.
