@echo off
chcp 65001 >nul
title Presentacion — Kroma Deck

cd /d "%~dp0"

echo ========================================================
echo   Kroma Deck - Iniciando estudio de presentaciones
echo ========================================================
echo.

if not exist "node_modules" (
  echo [1/3] No se encontro la carpeta node_modules. Instalando dependencias...
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] Fallo npm install. Revisa el mensaje anterior y verifica Node.js/npm.
    pause
    exit /b 1
  )
  echo.
) else (
  echo [1/3] Dependencias detectadas en node_modules.
)

echo [2/3] Esperando servidor en puerto 3000 para abrir ventanas independientes (Admin y Presentacion)...
start "" /b powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$ready = $false; for ($i = 0; $i -lt 80; $i++) { try { $c = New-Object System.Net.Sockets.TcpClient; $ar = $c.BeginConnect('127.0.0.1', 3000, $null, $null); if ($ar.AsyncWaitHandle.WaitOne(200, $false) -and $c.Connected) { $c.Close(); $ready = $true; break }; $c.Close() } catch {}; Start-Sleep -Milliseconds 250 }; if (-not $ready) { exit }; $paths = @((Join-Path $env:PROGRAMFILES 'Google\Chrome\Application\chrome.exe'), (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'), (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'), (Join-Path $env:PROGRAMFILES 'BraveSoftware\Brave-Browser\Application\brave.exe'), (Join-Path ${env:ProgramFiles(x86)} 'BraveSoftware\Brave-Browser\Application\brave.exe'), (Join-Path $env:LOCALAPPDATA 'BraveSoftware\Brave-Browser\Application\brave.exe'), (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'), (Join-Path $env:PROGRAMFILES 'Microsoft\Edge\Application\msedge.exe'), (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\Application\msedge.exe')); $browser = $paths | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; if (-not $browser) { Start-Process 'http://localhost:3000/?view=admin'; Start-Process 'http://localhost:3000/?view=present'; exit }; $q = [char]34; $code = 'using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text; public class WinApi { public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam); [DllImport(' + $q + 'user32.dll' + $q + ')] public static extern bool SetProcessDPIAware(); [DllImport(' + $q + 'user32.dll' + $q + ')] public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint); [DllImport(' + $q + 'user32.dll' + $q + ')] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); [DllImport(' + $q + 'user32.dll' + $q + ')] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam); [DllImport(' + $q + 'user32.dll' + $q + ')] public static extern bool IsWindowVisible(IntPtr hWnd); [DllImport(' + $q + 'user32.dll' + $q + ', CharSet=CharSet.Auto)] public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount); [DllImport(' + $q + 'user32.dll' + $q + ', CharSet=CharSet.Auto)] public static extern int GetWindowTextLength(IntPtr hWnd); public static List<IntPtr> GetChromeWindows() { var list = new List<IntPtr>(); EnumWindows((h, l) => { if (!IsWindowVisible(h) || GetWindowTextLength(h) == 0) return true; var sb = new StringBuilder(64); GetClassName(h, sb, sb.Capacity); if (sb.ToString() == ' + $q + 'Chrome_WidgetWin_1' + $q + ') list.Add(h); return true; }, IntPtr.Zero); return list; } }'; Add-Type -TypeDefinition $code; Add-Type -AssemblyName System.Windows.Forms; [WinApi]::SetProcessDPIAware() | Out-Null; $pri = [System.Windows.Forms.Screen]::PrimaryScreen; $sec = [System.Windows.Forms.Screen]::AllScreens | Where-Object { -not $_.Primary } | Select-Object -First 1; if (-not $sec) { $sec = $pri }; $ax = $sec.WorkingArea.X; $ay = $sec.WorkingArea.Y; $aw = $sec.WorkingArea.Width; $ah = [int]($sec.WorkingArea.Height / 2); $px = $pri.WorkingArea.X; $py = $pri.WorkingArea.Y; $pw = $pri.WorkingArea.Width; $ph = $pri.WorkingArea.Height; function Open-AppWin($url, $x, $y, $w, $h, $max) { $before = [WinApi]::GetChromeWindows(); $cli = @('--app=' + $url, '--new-window', '--window-position=' + $x + ',' + $y, '--window-size=' + $w + ',' + $h); Start-Process -FilePath $browser -ArgumentList $cli; $found = [IntPtr]::Zero; for ($k = 0; $k -lt 60; $k++) { Start-Sleep -Milliseconds 150; $now = [WinApi]::GetChromeWindows(); foreach ($hw in $now) { if (-not $before.Contains($hw)) { $found = $hw; break } }; if ($found -ne [IntPtr]::Zero) { break } }; if ($found -ne [IntPtr]::Zero) { [WinApi]::ShowWindow($found, 9) | Out-Null; [WinApi]::MoveWindow($found, $x, $y, $w, $h, $true) | Out-Null; Start-Sleep -Milliseconds 300; [WinApi]::MoveWindow($found, $x, $y, $w, $h, $true) | Out-Null; if ($max) { [WinApi]::ShowWindow($found, 3) | Out-Null } } }; Open-AppWin 'http://localhost:3000/?view=admin' $ax $ay $aw $ah $false; Open-AppWin 'http://localhost:3000/?view=present' $px $py $pw $ph $true"

echo [3/3] Iniciando servidor local en http://localhost:3000 ...
echo       Presiona Ctrl+C en esta ventana para detener el servidor al terminar.
echo.

call npm run dev
if errorlevel 1 (
  echo.
  echo [ERROR] El servidor termino con errores.
  pause
  exit /b 1
)
