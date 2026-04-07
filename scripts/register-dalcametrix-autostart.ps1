# Este script registra el arranque automático de DALCA-METRIX al inicio de Windows usando el Programador de Tareas.
# Ejecuta este archivo como administrador la primera vez.

$taskName = "DALCA-METRIX Autostart"
$scriptPath = "C:\DALCA-METRIX\autostart_dalcametrix.bat"

# Elimina la tarea previa si existe
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
}

# Crea la tarea para ejecutar al iniciar sesión cualquier usuario
$action = New-ScheduledTaskAction -Execute $scriptPath
$trigger = New-ScheduledTaskTrigger -AtLogOn
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Description "Inicia DALCA-METRIX automáticamente al iniciar sesión" -RunLevel Highest -Force

Write-Host "Tarea de inicio creada: $taskName ejecutará $scriptPath al iniciar sesión."
