# Удаление Звёздного паспорта: закрывает программу, убирает ярлык с рабочего стола и папку программы.
# Вызывается из Удалить.bat. Файл должен быть в UTF-8 с BOM, иначе Windows PowerShell 5.1 испортит русский текст.

$AppName = 'Звёздный паспорт'
$Host.UI.RawUI.WindowTitle = "Удаление: $AppName"
$Dir = $PSScriptRoot
Set-Location $env:TEMP  # из своей папки — иначе она занята и не удалится

function Done($message, $color = 'Gray') {
    Write-Host ''
    if ($message) { Write-Host $message -ForegroundColor $color }
    Read-Host 'Нажмите Enter, чтобы закрыть окно'
    exit
}

if (-not (Test-Path "$Dir\app.py") -or -not (Test-Path "$Dir\launch.vbs")) { Done 'Это не папка программы — ничего не удаляю.' Red }
if (Test-Path "$Dir\.git") { Done 'Это папка разработки (в ней .git) — не удаляю.' Red }

Write-Host 'Будет удалено:'
Write-Host "  папка программы $Dir (настройки, сохранённые паспорта, свой Python)"
Write-Host '  ярлык на рабочем столе'
Write-Host ''
# «Д» в английской раскладке — «L»
if ((Read-Host 'Удалить программу? (Д/Н)').Trim() -notmatch '^(д|да|l|y|yes)$') { Done 'Ничего не удалено.' }

# Программа — это процессы из папки программы (свой python.exe)
$running = @(Get-Process | Where-Object { $_.Path -and $_.Path.StartsWith("$Dir\", [StringComparison]::OrdinalIgnoreCase) })
if ($running.Count) {
    Write-Host 'Закрываю программу...'
    $running | Stop-Process -Force -ErrorAction SilentlyContinue
    $running | ForEach-Object { $_.WaitForExit(5000) | Out-Null }
}

$link = Join-Path ([Environment]::GetFolderPath('Desktop')) "$AppName.lnk"
if (Test-Path $link) {
    try {
        # Ярлык мог остаться от другой копии программы — его не трогаем
        $target = (New-Object -ComObject WScript.Shell).CreateShortcut($link).Arguments
        if ($target -and $target.IndexOf("$Dir\launch.vbs", [StringComparison]::OrdinalIgnoreCase) -ge 0) {
            Remove-Item $link -Force -ErrorAction Stop
            Write-Host 'Ярлык с рабочего стола удалён.'
        } else {
            Write-Host 'Ярлык на рабочем столе ведёт в другую копию программы — оставляю.'
        }
    } catch { Write-Host ('Не удалось удалить ярлык: ' + $_.Exception.Message) -ForegroundColor Yellow }
}

Write-Host 'Удаляю папку программы...'
# Файлы только что закрытых процессов освобождаются не сразу — пробуем несколько раз
for ($i = 0; $i -lt 10 -and (Test-Path $Dir); $i++) {
    if ($i) { Start-Sleep -Milliseconds 700 }
    Remove-Item $Dir -Recurse -Force -ErrorAction SilentlyContinue
}
if (Test-Path $Dir) {
    $left = @(Get-ChildItem $Dir -Recurse -File -Force -ErrorAction SilentlyContinue)
    Write-Host "Не всё удалилось (файлов осталось: $($left.Count)) — какой-то файл занят другой программой." -ForegroundColor Yellow
    Write-Host "Перезагрузите компьютер и удалите папку сами: $Dir"
}
Done "$AppName удалён." Green
