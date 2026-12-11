param([string]$File)
$ErrorActionPreference = "Stop"
if (-not $File) {
  $File = (Get-ChildItem backups\*.dump | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
Write-Host "Restoring from: $File"
docker compose cp "$File" db:/tmp/restore.dump
docker compose exec -T db pg_restore -U pg -d packageguard --clean --if-exists /tmp/restore.dump
docker compose restart app
Write-Host "Restore complete: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -ForegroundColor Green