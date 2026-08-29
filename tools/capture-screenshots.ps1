<#
    Captures the Play Store screenshots from the release build running on a connected device.

    These are not mock-ups. The script drives the real signed APK and pulls the frames, because
    Play rejects listings whose screenshots do not match the shipped UI — and a mock-up is the
    first thing to stop matching.

    Four things this handles that a naive script does not:

      1. The display is forced to 1080x1920. Every current phone is 20:9, which is 2.22:1 and over
         Play's 2:1 aspect limit for phone screenshots. The original size is restored in `finally`,
         including on failure.

      2. SystemUI demo mode fixes the clock at 00:13 — the time the whole game is about — pins the
         battery to 100% and hides the network icons. A listing screenshot with a 14% battery and a
         Wi-Fi warning triangle looks like somebody's phone rather than a product.

      3. Taps are resolved from the accessibility tree rather than hardcoded coordinates. Every
         control in the app carries an accessibilityLabel, so `Tap-Label` finds the node and taps
         its centre. A coordinate table would silently drift the first time a layout changed.

      4. The device-side file is deleted before every capture and its size checked after. `adb pull`
         will happily return a stale file from a previous run, which looks exactly like success.

    Usage:
        npm run shots

    Requires: the release APK installed on a connected device or emulator.
#>

$ErrorActionPreference = 'Stop'

$adb = "C:\Android\Sdk\platform-tools\adb.exe"
$package = "com.aftermidnight.novel"
$activity = "$package/.MainActivity"
$out = Join-Path $PSScriptRoot "..\store\screenshots"
New-Item -ItemType Directory -Force -Path $out | Out-Null

function Invoke-Adb {
    param([Parameter(ValueFromRemainingArguments = $true)][string[]] $Arguments)
    & $adb @Arguments
}

function Wait-Frame {
    param([int] $Ms = 1100)
    Start-Sleep -Milliseconds $Ms
}

<#
    Finds a node in the accessibility tree and taps its centre.

    Matches on content-desc first (that is what accessibilityLabel becomes) and falls back to the
    visible text, so a plain label still works. Throws rather than tapping blind: a missed tap
    produces a screenshot of the wrong screen, which is worse than a failure.
#>
function Tap-Label {
    param(
        [Parameter(Mandatory = $true)][string] $Match,
        [int] $TimeoutSeconds = 12
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        Invoke-Adb shell rm -f /sdcard/ui.xml | Out-Null
        Invoke-Adb shell uiautomator dump /sdcard/ui.xml 2>&1 | Out-Null
        $xml = (Invoke-Adb shell cat /sdcard/ui.xml) -join ''

        if ($xml) {
            # Each node carries bounds="[x1,y1][x2,y2]"; tap the middle of the first that matches.
            $pattern = '<node[^>]*?(?:content-desc|text)="([^"]*' + [regex]::Escape($Match) +
                       '[^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"'
            $m = [regex]::Match($xml, $pattern)
            if (-not $m.Success) {
                # Attributes can appear in either order depending on the node.
                $pattern2 = '<node[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"[^>]*?(?:content-desc|text)="([^"]*' +
                            [regex]::Escape($Match) + '[^"]*)"'
                $m2 = [regex]::Match($xml, $pattern2)
                if ($m2.Success) {
                    $x = ([int]$m2.Groups[1].Value + [int]$m2.Groups[3].Value) / 2
                    $y = ([int]$m2.Groups[2].Value + [int]$m2.Groups[4].Value) / 2
                    Invoke-Adb shell input tap ([int]$x) ([int]$y) | Out-Null
                    Wait-Frame
                    return
                }
            } else {
                $x = ([int]$m.Groups[2].Value + [int]$m.Groups[4].Value) / 2
                $y = ([int]$m.Groups[3].Value + [int]$m.Groups[5].Value) / 2
                Invoke-Adb shell input tap ([int]$x) ([int]$y) | Out-Null
                Wait-Frame
                return
            }
        }
        Start-Sleep -Milliseconds 600
    }
    throw "Could not find anything matching '$Match' on screen."
}

function Get-Shot {
    param([string] $Name)

    Invoke-Adb shell rm -f /sdcard/shot.png | Out-Null
    Invoke-Adb shell screencap -p /sdcard/shot.png | Out-Null

    # `screencap` fails on the device, so a failure is silent from here. Check the file exists and
    # is a plausible size before pulling it.
    $size = (Invoke-Adb shell stat -c %s /sdcard/shot.png) -join ''
    if (-not $size -or [int]$size -lt 10000) {
        throw "screencap produced nothing for $Name"
    }

    $target = Join-Path $out "$Name.png"
    Invoke-Adb pull /sdcard/shot.png $target | Out-Null
    Write-Host ("  {0,-28} {1} KB" -f "$Name.png", [math]::Round((Get-Item $target).Length / 1KB))
}

try {
    Write-Host "Preparing the device..."

    # Airplane mode: the whole claim of this app is that it needs no connection, so the
    # screenshots are taken with no connection.
    Invoke-Adb shell settings put global airplane_mode_on 1 | Out-Null
    Invoke-Adb shell su root am broadcast -a android.intent.action.AIRPLANE_MODE 2>&1 | Out-Null

    Invoke-Adb shell wm size 1080x1920 | Out-Null
    Invoke-Adb shell wm density 420 | Out-Null

    # A clean status bar, with the clock at the time the game is named after.
    Invoke-Adb shell settings put global sysui_demo_allowed 1 | Out-Null
    Invoke-Adb shell am broadcast -a com.android.systemui.demo -e command enter | Out-Null
    Invoke-Adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0013 | Out-Null
    Invoke-Adb shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false | Out-Null
    Invoke-Adb shell am broadcast -a com.android.systemui.demo -e command network -e wifi hide -e mobile hide | Out-Null
    Invoke-Adb shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false | Out-Null

    # Start from a clean save so the run is reproducible.
    Invoke-Adb shell pm clear $package | Out-Null
    Invoke-Adb shell am start -n $activity | Out-Null
    Wait-Frame 4000

    Write-Host "Capturing..."

    # 1 — the menu, first launch
    Get-Shot "01-menu"

    # 2 — the character creator
    Tap-Label "Begin"
    Wait-Frame 1500
    Get-Shot "02-creator"

    # 3 — the cold open and the first scene
    Tap-Label "Wake up"
    Wait-Frame 5000
    Get-Shot "03-story-opening"

    # 4 — a choice point. Advance past the opening narration until the options appear.
    for ($i = 0; $i -lt 4; $i++) {
        Invoke-Adb shell input tap 540 1500 | Out-Null
        Wait-Frame 1400
    }
    Get-Shot "04-choice"

    # 5 — play far enough to collect a diary entry, then open the diary
    Tap-Label "Check your pockets"
    Wait-Frame 1500
    for ($i = 0; $i -lt 6; $i++) {
        Invoke-Adb shell input tap 540 1500 | Out-Null
        Wait-Frame 1300
    }
    Tap-Label "Open diary"
    Wait-Frame 1500
    Get-Shot "05-diary"

    # 6 — chapters
    Tap-Label "Go back"
    Wait-Frame 1200
    Tap-Label "Chapter 1"
    Wait-Frame 1200
    Tap-Label "Chapters"
    Wait-Frame 1500
    Get-Shot "06-chapters"

    # 7 — characters and relationships
    Tap-Label "Go back"
    Wait-Frame 1200
    Tap-Label "Characters"
    Wait-Frame 1500
    Get-Shot "07-characters"

    # 8 — settings
    Tap-Label "Go back"
    Wait-Frame 1200
    Tap-Label "Settings"
    Wait-Frame 1500
    Get-Shot "08-settings"

    Write-Host ""
    Write-Host "Screenshots written to store\screenshots"
}
finally {
    Write-Host "Restoring the device..."
    Invoke-Adb shell am broadcast -a com.android.systemui.demo -e command exit 2>&1 | Out-Null
    Invoke-Adb shell wm size reset 2>&1 | Out-Null
    Invoke-Adb shell wm density reset 2>&1 | Out-Null
    Invoke-Adb shell settings put global airplane_mode_on 0 2>&1 | Out-Null
}
