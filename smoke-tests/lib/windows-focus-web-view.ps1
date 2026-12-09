param(
    [Parameter(Mandatory = $true)][int]$ProcessId
)

# Asks a window of the process to run its focus handover, as an activation does, so the web view's
# document takes the focus a click into the window would give it. WebView2 refuses clipboard writes
# while the document does not have focus, and the window is shown before the web view is visible, so
# the handover at that moment can be missed.

Add-Type -Namespace GraftSmokeTests -Name Win32 -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
'@

$handle = (Get-Process -Id $ProcessId).MainWindowHandle
if ($handle -eq [IntPtr]::Zero) {
    Write-Error "The process $ProcessId has no main window."
    exit 1
}
[GraftSmokeTests.Win32]::SendMessage($handle, 0x0007, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
