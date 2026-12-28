@echo off
setlocal
set "MLFLOW_STORE=%~dp0..\artifacts\mlflow-local"
if not exist "%MLFLOW_STORE%" mkdir "%MLFLOW_STORE%"
pushd "%MLFLOW_STORE%" || exit /b 1
set "PYTHONUTF8=1"
echo Starting MLflow at http://127.0.0.1:5000
echo Leave this window open while using the dashboard.
python -m mlflow server --host 127.0.0.1 --port 5000 --workers 1 --backend-store-uri sqlite:///mlflow-local.db --artifacts-destination ./mlruns
set "MLFLOW_RESULT=%ERRORLEVEL%"
popd
if not "%MLFLOW_RESULT%"=="0" pause
exit /b %MLFLOW_RESULT%
