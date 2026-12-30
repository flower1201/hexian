@echo off
setlocal
cd /d "%~dp0"
set "TEMP=%~dp0cache"
set "TMP=%TEMP%"
set "HF_HOME=%TEMP%\hf"
set "TORCH_HOME=%TEMP%\torch"
set "TORCHINDUCTOR_CACHE_DIR=%TEMP%\inductor"
set "CUDA_CACHE_PATH=%TEMP%\cuda"
set "TRITON_CACHE_DIR=%TEMP%\triton"
set "PYTORCH_KERNEL_CACHE_PATH=%TEMP%\kernels"
set "HF_HUB_OFFLINE=1"
if not exist "%TEMP%" mkdir "%TEMP%"
cd /d "%~dp0ComfyUI_windows_portable"
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --listen 127.0.0.1 --port 8188 --extra-model-paths-config ..\paths.yaml --reserve-vram 1.5 --preview-method none --disable-auto-launch --offline
if errorlevel 1 pause

