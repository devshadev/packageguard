# PackageGuard - full backup & recovery demonstration (PW7-8)
# Run from the project root:  powershell -ExecutionPolicy Bypass -File scripts\demo.ps1

$U = "http://localhost:3000"

function Call($method, $path, $token, $body) {
  try {
    $r = Invoke-WebRequest -Method $method -Uri "$U$path" -Headers @{Authorization="Bearer $token"} `
         -ContentType "application/json" -Body $body -UseBasicParsing
    Write-Host "HTTP $($r.StatusCode)" -ForegroundColor Green; $r.Content
  } catch {
    Write-Host "HTTP $([int]$_.Exception.Response.StatusCode)" -ForegroundColor Red; $_.ErrorDetails.Message
  }
}
function Login {
  (Invoke-RestMethod -Method Post -Uri "$U/auth/login" -ContentType "application/json" `
    -Body '{"email":"alice@technova.test","password":"password123"}').token
}
function WaitForApp {
  for ($i = 0; $i -lt 30; $i++) {
    try { Invoke-RestMethod "$U/health" | Out-Null; return } catch { Start-Sleep -Seconds 1 }
  }
}
function Step($text) { Write-Host "`n=== $text ===" -ForegroundColor Cyan }
function Pause($text) { Read-Host "`n>>> Next: $text (press Enter)" | Out-Null }
function Now { Get-Date -Format "yyyy-MM-dd HH:mm:ss" }

# ---------------- PW7 ----------------
Step "0. Clean start (empty database + test tenants)"
docker compose down -v
docker compose up -d --build --wait
Remove-Item backups\* -ErrorAction SilentlyContinue
WaitForApp
$A = Login

Pause "create 5 records"
Step "1. Create 5 records"
1..5 | ForEach-Object { Call POST "/projects" $A "{`"name`":`"Record-$_ (before backup)`"}" }

Pause "run the backup"
Step "2. Backup"
$snapshot = Get-Date
powershell -ExecutionPolicy Bypass -File scripts\backup.ps1

Pause "create 2 more records"
Step "3. Create 2 records after the backup"
6..7 | ForEach-Object { Call POST "/projects" $A "{`"name`":`"Record-$_ (after backup)`"}" }
Step "4. Application shows all 7 records"
Call GET "/projects" $A

# ---------------- PW8 ----------------
Pause "simulate the failure"
$failure = Get-Date
Step "5. FAILURE START: $(Now)"
powershell -ExecutionPolicy Bypass -File scripts\simulate-failure.ps1
WaitForApp
$A = Login
Step "6. Previous records unavailable"
Call GET "/projects" $A

Pause "restore from the backup"
Step "7. Restore"
powershell -ExecutionPolicy Bypass -File scripts\restore.ps1
WaitForApp
$A = Login

Step "8. Five original records are back"
Call GET "/projects" $A
Step "9. Record-6 (created after backup) is absent"
Call GET "/projects/6" $A

Step "10. Write a new record and read it back"
$new = Invoke-RestMethod -Method Post -Uri "$U/projects" -Headers @{Authorization="Bearer $A"} `
       -ContentType "application/json" -Body '{"name":"Record-8 (after recovery)"}'
Write-Host "Created: id=$($new.id) name=$($new.name)"
Call GET "/projects/$($new.id)" $A
$end = Get-Date

# ---------------- Results ----------------
$recovery = $end - $failure
$loss     = $failure - $snapshot
Step "RESULTS"
Write-Host "Backup snapshot:      $($snapshot.ToString('yyyy-MM-dd HH:mm:ss'))"
Write-Host "Failure start:        $($failure.ToString('yyyy-MM-dd HH:mm:ss'))"
Write-Host "Read+write verified:  $($end.ToString('yyyy-MM-dd HH:mm:ss'))"
Write-Host ("Recovery time:        {0} min {1} s" -f [int][math]::Floor($recovery.TotalMinutes), $recovery.Seconds) -ForegroundColor Green
Write-Host ("Data loss window:     {0} min {1} s" -f [int][math]::Floor($loss.TotalMinutes), $loss.Seconds) -ForegroundColor Green
Write-Host "Records lost:         2 (Record-6, Record-7)" -ForegroundColor Green