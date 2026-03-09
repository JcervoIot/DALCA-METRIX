param(
    [int]$Minutes = 20,
    [string]$Task = "Actualizar memoria del repo y bitacora (AVANCES/PENDIENTES)"
)

if ($Minutes -lt 1) {
    Write-Error "Minutes must be 1 or higher."
    exit 1
}

Write-Host "[Reminder] Timer started. Interval: $Minutes minutes."
Write-Host "[Reminder] Task: $Task"
Write-Host "[Reminder] Keep this terminal open. Press Ctrl+C to stop."

while ($true) {
    Start-Sleep -Seconds ($Minutes * 60)

    $stamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Write-Host ""
    Write-Host "[REMINDER $stamp] $Task"

    try {
        [console]::beep(1000, 250)
        Start-Sleep -Milliseconds 150
        [console]::beep(1200, 250)
    }
    catch {
        # Some terminals do not support beep.
    }
}
