param(
    [ValidateSet("start", "stop", "reload", "test", "status")]
    [string]$Action = "start"
)

$nginxBin = "C:\nginx\nginx.exe"
$nginxPrefix = "C:\nginx"
$nginxConf = "$PSScriptRoot\nginx\nginx.conf"

switch ($Action) {
    "test" {
        & $nginxBin -t -p $nginxPrefix -c $nginxConf
    }
    "reload" {
        & $nginxBin -p $nginxPrefix -c $nginxConf -s reload
        Write-Host "Nginx API Gateway reloaded successfully." -ForegroundColor Green
    }
    "stop" {
        & $nginxBin -p $nginxPrefix -c $nginxConf -s stop
        Write-Host "Nginx API Gateway stopped." -ForegroundColor Yellow
    }
    "status" {
        try {
            $res = Invoke-RestMethod -Uri "http://localhost:8080/gateway-health" -TimeoutSec 2
            Write-Host "Gateway status: $($res.status)" -ForegroundColor Green
        } catch {
            Write-Host "Gateway is not running or not responding on port 8080." -ForegroundColor Red
        }
    }
    "start" {
        & $nginxBin -t -p $nginxPrefix -c $nginxConf
        if ($LASTEXITCODE -ne 0) {
            Write-Error "Configuration test failed."
            return
        }
        Start-Process -FilePath $nginxBin -ArgumentList "-p $nginxPrefix -c `"$nginxConf`"" -WindowStyle Hidden
        Start-Sleep -Seconds 1
        Write-Host "Nginx API Gateway started on http://localhost:8080" -ForegroundColor Green
    }
}

