' Silent launcher for the desktop shortcut. Keep this file ASCII only.
' python\ comes ready inside the archive -> start the program hidden at once (it lives as an icon near the clock).
' python\ damaged/missing, or requirements.txt changed in an update -> run start.ps1 hidden (--hidden: progress is an icon near the clock);
' it downloads Python only if python\ is broken and fetches packages only if requirements.txt changed.
Option Explicit
Dim fso, sh, dir, py, args, i
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
py = dir & "\python\python.exe"
args = ""
For i = 0 To WScript.Arguments.Count - 1
    args = args & " """ & WScript.Arguments(i) & """"
Next
sh.CurrentDirectory = dir

If PythonIntact() And ReadAll(dir & "\requirements.txt") = ReadAll(dir & "\python\requirements.installed") Then
    ' Splash window "starting..." so it is visible that the click worked; it closes itself when cache\ready.txt appears
    On Error Resume Next
    fso.DeleteFile dir & "\cache\ready.txt", True
    If fso.FileExists(dir & "\splash.hta") Then sh.Run "mshta.exe """ & dir & "\splash.hta"" """ & dir & "\cache\ready.txt""", 1, False
    On Error GoTo 0
    sh.Run """" & py & """ app.py --tray" & args, 0, False
    On Error Resume Next
    For i = 1 To 15
        WScript.Sleep 300
        If sh.AppActivate("Star Passport") Then Exit For
    Next
    On Error GoTo 0
Else
    sh.Run "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & dir & "\start.ps1"" --hidden" & args, 0, False
End If

Function PythonIntact()
    ' Quick sanity check of the bundled Python (start.ps1 checks it properly)
    PythonIntact = fso.FileExists(py) And fso.FileExists(dir & "\python\python311.dll") And fso.FileExists(dir & "\python\python311._pth") And fso.FolderExists(dir & "\python\Lib\site-packages\flask") And fso.FolderExists(dir & "\python\Lib\site-packages\tzdata")
End Function

Function ReadAll(path)
    ReadAll = "-"
    If fso.FileExists(path) Then
        If fso.GetFile(path).Size > 0 Then ReadAll = fso.OpenTextFile(path).ReadAll()
    End If
End Function
