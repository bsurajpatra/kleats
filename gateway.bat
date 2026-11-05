@echo off
set NGINX_BIN=C:\nginx\nginx.exe
set NGINX_PREFIX=C:\nginx
set NGINX_CONF=%~dp0nginx\nginx.conf

if "%1"=="test" (
    "%NGINX_BIN%" -t -p "%NGINX_PREFIX%" -c "%NGINX_CONF%"
) else if "%1"=="reload" (
    "%NGINX_BIN%" -p "%NGINX_PREFIX%" -c "%NGINX_CONF%" -s reload
    echo Nginx API Gateway reloaded successfully.
) else if "%1"=="stop" (
    "%NGINX_BIN%" -p "%NGINX_PREFIX%" -c "%NGINX_CONF%" -s stop
    echo Nginx API Gateway stopped.
) else if "%1"=="status" (
    curl -i http://localhost:8080/gateway-health
) else (
    echo Validating configuration...
    "%NGINX_BIN%" -t -p "%NGINX_PREFIX%" -c "%NGINX_CONF%"
    if errorlevel 1 (
        echo Configuration test failed. Aborting start.
        exit /b 1
    )
    echo Starting Nginx API Gateway on port 8080...
    start "" "%NGINX_BIN%" -p "%NGINX_PREFIX%" -c "%NGINX_CONF%"
    timeout /t 1 /nobreak >nul
    curl -s http://localhost:8080/gateway-health
    echo.
    echo Nginx API Gateway is running on http://localhost:8080
)

