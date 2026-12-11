$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path backups | Out-Null
$ts   = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$snap = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

docker compose exec -T db pg_dump -U pg -d packageguard -Fc -f /tmp/backup.dump
docker compose cp db:/tmp/backup.dump "backups/packageguard_$ts.dump"
"Snapshot time: $snap" | Out-File "backups/packageguard_$ts.txt"

Write-Host "Backup created: backups/packageguard_$ts.dump"
Write-Host "Snapshot time:  $snap" -ForegroundColor Green