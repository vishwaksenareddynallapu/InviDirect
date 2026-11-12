$ErrorActionPreference = "Stop"

if (-not $env:MONGODB_URI) {
  $env:MONGODB_URI = Read-Host "Enter your MongoDB connection string"
}
$env:CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"

$apiDir = Join-Path $PSScriptRoot "artifacts\api-server"
$frontendDir = Join-Path $PSScriptRoot "artifacts\smart-factory-iot"

$mongoUri = $env:MONGODB_URI
$backendCors = $env:CORS_ORIGINS

Start-Process powershell -ArgumentList @(
  "-NoExit",
  "-Command",
  "`$env:MONGODB_URI='$mongoUri'; `$env:PORT='5000'; `$env:CORS_ORIGINS='$backendCors'; Set-Location '$apiDir'; pnpm run start"
)

Remove-Item Env:\PORT -ErrorAction SilentlyContinue

Set-Location $frontendDir
pnpm run dev
