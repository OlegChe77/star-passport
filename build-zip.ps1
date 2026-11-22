# Собирает архивы для раздачи и для релиза на GitHub (в обоих — папка «Звёздный паспорт»):
#  dist\star-passport.zip         — полный, с готовым Python 3.11.9 и пакетами (папка python\): при первом запуске ничего не скачивается;
#  dist\star-passport-update.zip  — то же без python\ (~1 МБ): его качает самообновление (python\ у пользователя уже есть).
# Оба прикладываются к релизу. Готовый Python собирается в dist\python-build (tools\get_python.ps1) и переиспользуется,
# пока не изменились requirements.txt и сам скрипт; -RebuildPython — собрать заново (свежие версии пакетов, делать перед релизом).
# Личное (настройки, журнал, сохранённые паспорта) и файлы разработки не попадают. Свой python\ разработки не берётся.
# Запуск: powershell -NoProfile -ExecutionPolicy Bypass -File build-zip.ps1 [-RebuildPython]
# Файл должен быть в UTF-8 с BOM, иначе Windows PowerShell 5.1 испортит русский текст.
param([switch]$RebuildPython)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$Name = 'Звёздный паспорт'
$Root = $PSScriptRoot
$Out = Join-Path $Root 'dist\star-passport.zip'  # имя = ASSET в updater.py
$OutUpdate = Join-Path $Root 'dist\star-passport-update.zip'  # имя = ASSET_UPDATE в updater.py
$PyBuild = Join-Path $Root 'dist\python-build'
$Requirements = Join-Path $Root 'requirements.txt'

# Имена в корне папки программы, которые не берём
$Skip = @(
    'settings.json', 'program.log', 'cache', 'Паспорта', 'tests', 'CLAUDE.md', 'docs',  # личное и разработка
    '.venv', 'python', 'python.new', 'dist', 'update', '.claude', 'build-zip.ps1',      # ставится само / сборка
    '.git', '.gitignore', '.gitattributes'                                              # только для GitHub
)

$files = Get-ChildItem $Root -Force | Where-Object { $Skip -notcontains $_.Name -and $_.Name -notlike 'CLAUDE.md.tmp*' } |
    ForEach-Object { if ($_.PSIsContainer) { Get-ChildItem $_.FullName -Recurse -File -Force } else { $_ } } |
    Where-Object { $_.FullName -notmatch '\\__pycache__\\' -and $_.Extension -ne '.pyc' }

foreach ($need in 'app.py', 'updater.py', 'VERSION', 'start.ps1', 'launch.vbs', 'splash.hta', 'Запуск.bat', 'requirements.txt', 'web\index.html', 'web\report.html', 'explain.py', 'web\explain.js', 'tools\get_python.ps1') {
    if (-not (Test-Path (Join-Path $Root $need))) { throw "Нет файла $need" }
}

# ---- готовый Python с пакетами ----
$installed = Join-Path $PyBuild 'requirements.installed'
$getPython = Join-Path $Root 'tools\get_python.ps1'
$fresh = (Test-Path (Join-Path $PyBuild 'python.exe')) -and (Test-Path $installed) -and
    ((Get-Content -Raw $installed) -eq (Get-Content -Raw $Requirements)) -and
    ((Get-Item $installed).LastWriteTime -gt (Get-Item $getPython).LastWriteTime)
if ($RebuildPython -or -not $fresh) {
    Write-Host 'Собираю python\ (Python + пакеты)...'
    . $getPython
    New-Item -ItemType Directory -Force (Split-Path $PyBuild) | Out-Null
    if (-not (Install-EmbeddedPython $PyBuild $Requirements)) { throw 'Не удалось собрать python\' }
} else {
    Write-Host 'python\ уже собран (dist\python-build), использую его. Заново — ключ -RebuildPython.'
}
# Проверка: Python запускается и все пакеты импортируются
$py = Join-Path $PyBuild 'python.exe'
& $py -c 'import flask, pystray, PIL, swisseph, tzdata, pip' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Собранный python\ не проходит проверку (пакеты не импортируются)' }
$pyFiles = Get-ChildItem $PyBuild -Recurse -File -Force | Where-Object { $_.FullName -notmatch '\\__pycache__\\' -and $_.Extension -ne '.pyc' }

# Сами пишем записи с «/»: Compress-Archive в PowerShell 5.1 ставит «\», и другие программы видят их как часть имени.
# Русские имена .NET пишет в UTF-8 с флагом — Проводник Windows их читает.
function New-Zip($path, $entries) {
    New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
    if (Test-Path $path) { Remove-Item $path }
    $zip = [System.IO.Compression.ZipFile]::Open($path, 'Create')
    try {
        foreach ($e in $entries) {
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $e.Path, $e.Entry, 'Optimal') | Out-Null
        }
    } finally {
        $zip.Dispose()
    }
}

$appEntries = foreach ($f in $files) {
    $rel = $f.FullName.Substring($Root.Length + 1) -replace '\\', '/'
    Write-Host "  $rel"
    [pscustomobject]@{ Path = $f.FullName; Entry = "$Name/$rel" }
}
$pyEntries = foreach ($f in $pyFiles) {
    [pscustomobject]@{ Path = $f.FullName; Entry = "$Name/python/" + ($f.FullName.Substring($PyBuild.Length + 1) -replace '\\', '/') }
}
Write-Host "  python\ ($(@($pyEntries).Count) файлов)"

New-Zip $OutUpdate $appEntries
New-Zip $Out (@($appEntries) + @($pyEntries))

foreach ($z in $Out, $OutUpdate) {
    $size = (Get-Item $z).Length
    $hash = (Get-FileHash -Algorithm SHA256 $z).Hash.ToLower()
    Write-Host ("Готово: $z ({0:N1} МБ)" -f ($size / 1MB)) -ForegroundColor Green
    Write-Host "SHA-256: $hash"
}
Write-Host "Файлов программы: $(@($appEntries).Count), файлов python\: $(@($pyEntries).Count)"
