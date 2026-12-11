$start = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
Write-Host "FAILURE SIMULATION START: $start" -ForegroundColor Red
docker compose down -v          # deletes the database volume
docker compose up -d --wait     # starts with a new, empty volume
Write-Host "Application running with an EMPTY data store"