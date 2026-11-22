# Запуск Звёздного паспорта: ставит всё недостающее и запускает программу.
# Вызывается из Запуск.bat (с окном) и из launch.vbs с --hidden (без окна: ход установки — значок у часов,
# ошибка — окно сообщения). Файл должен быть в UTF-8 с BOM, иначе Windows PowerShell 5.1 испортит русский текст.

$AppName = 'Звёздный паспорт'
$Host.UI.RawUI.WindowTitle = $AppName
$ProgressPreference = 'SilentlyContinue'  # без этого Invoke-WebRequest качает в разы медленнее
Set-Location $PSScriptRoot
$Hidden = $args -contains '--hidden'
$AppArgs = @($args | Where-Object { $_ -ne '--hidden' })

# Свой Python (встроенный, 3.11) лежит в папке программы (python\) и приходит готовым в архиве — с пакетами.
# Скачивание с python.org (tools\get_python.ps1) — только запасной путь, если папка python\ повреждена или пуста.
. (Join-Path $PSScriptRoot 'tools\get_python.ps1')
$PyDir = Join-Path $PSScriptRoot 'python'
$Python = Join-Path $PyDir 'python.exe'

function Fail($message) {
    if ($Hidden) {
        if ($Tray) { $Tray.Dispose() }
        [System.Windows.Forms.MessageBox]::Show($message, $AppName, 'OK', 'Error') | Out-Null
        exit 1
    }
    Write-Host ''
    Write-Host $message -ForegroundColor Red
    Read-Host 'Нажмите Enter, чтобы закрыть окно'
    exit 1
}

function New-DesktopShortcut {
    # Ярлык запускает launch.vbs: он открывает программу без чёрного окна
    $link = Join-Path ([Environment]::GetFolderPath('Desktop')) "$AppName.lnk"
    if (Test-Path $link) { return }
    try {
        $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
        $shortcut.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
        $shortcut.Arguments = '"' + (Join-Path $PSScriptRoot 'launch.vbs') + '"'
        $shortcut.WorkingDirectory = $PSScriptRoot
        $shortcut.IconLocation = (Join-Path $PSScriptRoot 'web\icon.ico') + ',0'
        $shortcut.Description = 'Натальная карта, числа и прогноз на сегодня'
        $shortcut.Save()
        Write-Host "На рабочем столе появился ярлык «$AppName»."
    } catch {
        Write-Host ('Не удалось создать ярлык: ' + $_.Exception.Message)
    }
}

function Test-Python($exe) {
    # Python цел: запускается, есть pip и все нужные пакеты (Flask и остальные)
    if (-not (Test-Path $exe)) { return $false }
    try {
        & $exe -c 'import sys, pip; sys.exit(0 if sys.version_info >= (3, 9) else 1)' 2>$null | Out-Null
        return $LASTEXITCODE -eq 0
    } catch {
        return $false
    }
}

function Test-Packages {
    try {
        & $Python -c 'import flask, pystray, PIL, swisseph, tzdata' 2>$null | Out-Null
        return $LASTEXITCODE -eq 0
    } catch {
        return $false
    }
}

# Ярлык нажали ещё раз, пока идёт установка, — вторая не нужна: программу запустит первая
$Mutex = [System.Threading.Mutex]::new($false, 'Local\star-passport-start-' + ($PSScriptRoot -replace '[\\:]', '_'))
try { $owned = $Mutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $owned = $true }
if (-not $owned) {
    if (-not $Hidden) { Write-Host 'Установка уже идёт - программа запустится сама.'; Start-Sleep -Seconds 4 }
    exit 0
}

$Tray = $null
if ($Hidden) {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $Tray = New-Object System.Windows.Forms.NotifyIcon
    $Tray.Icon = New-Object System.Drawing.Icon (Join-Path $PSScriptRoot 'web\icon.ico')
    $Tray.Text = "${AppName}: установка..."
    $Tray.Visible = $true
    $Tray.ShowBalloonTip(15000, $AppName, 'Устанавливаю нужные компоненты — это займёт пару минут. Страница откроется сама.', 'Info')
}

if (-not (Test-Python $Python)) {
    if (Test-Path $PyDir) { Write-Host 'Python программы повреждён, ставлю заново (нужен интернет)...' }
    else { Write-Host 'Папки python нет, скачиваю Python (нужен интернет, пара минут)...' }
    if (-not (Install-EmbeddedPython $PyDir) -or -not (Test-Python $Python)) {
        Fail 'Не удалось установить Python. Проверьте интернет и запустите снова.'
    }
}

# Пакеты приходят в python\ из архива. Нужны они только если requirements.txt в новой версии изменился
# (самообновление не трогает python\) или что-то из пакетов испорчено: pip тогда докачивает недостающее.
$Installed = Join-Path $PyDir 'requirements.installed'
$Same = (Test-Path $Installed) -and ((Get-Content -Raw requirements.txt) -eq (Get-Content -Raw $Installed))
$Intact = Test-Packages
if ($Same -and $Intact) {
    Write-Host 'Компоненты на месте.'
} else {
    # Пакеты повреждены (стёрта папка пакета, а запись о нём осталась) — pip без --force-reinstall это не заметит
    $Force = @(); if (-not $Intact) { $Force = @('--force-reinstall') }
    Write-Host 'Доставляю компоненты (нужен интернет)...'
    & $Python -m pip install -q --disable-pip-version-check --no-warn-script-location @Force -r requirements.txt | Out-Null
    if ($LASTEXITCODE -ne 0 -or -not (Test-Packages)) {
        if (-not (Test-Packages)) { Fail 'Не удалось установить компоненты. Проверьте интернет и запустите снова.' }
        Write-Host 'Не удалось обновить компоненты - запускаю с теми, что есть.'
    } else {
        # По этой копии launch.vbs понимает, что всё установлено и окно больше не нужно
        Copy-Item requirements.txt (Join-Path $PyDir 'requirements.installed')
    }
}

New-DesktopShortcut

# Программа работает без окна: значок у часов, меню по правому щелчку
Start-Process -FilePath $Python -ArgumentList (@('app.py', '--tray') + $AppArgs) -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
if ($Hidden) { $Tray.Dispose(); exit 0 }
Write-Host ''
Write-Host 'Готово! Программа работает в фоне: значок со звездой у часов (справа внизу).' -ForegroundColor Green
Write-Host 'Это окно закроется само.'
Start-Sleep -Seconds 4
