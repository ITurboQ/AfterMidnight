<#
    Records an end-to-end screen capture of the game running on a connected device.

    This is the deliverable the brief calls a "screen-recording of the app running end-to-end", so
    it drives the real signed build through a real playthrough rather than a scripted highlight
    reel: menu, character creation, the cold open, a branching choice, the diary, the relationship
    screen, chapters and settings.

    Two constraints worth knowing about:

      * `adb shell screenrecord` caps at 180 seconds per file and cannot record audio. The run
        below is paced to fit comfortably inside that.
      * The recording only flushes when `screenrecord` exits cleanly, so the script waits for the
        process rather than killing it — a killed capture produces a truncated, unplayable file.

    Usage:
        npm run demo

    Requires: the release APK installed on a connected device or emulator.
#>

$ErrorActionPreference = 'Stop'

$adb = "C:\Android\Sdk\platform-tools\adb.exe"
$package = "com.aftermidnight.novel"
$activity = "$package/.MainActivity"
$outDir = Join-Path $PSScriptRoot "..\release"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outFile = Join-Path $outDir "AfterMidnight-demo.mp4"

function Invoke-Adb {
    param([Parameter(ValueFromRemainingArguments = $true)][string[]] $Arguments)
    & $adb @Arguments
}

function Wait-Frame {
    param([int] $Ms = 1200)
    Start-Sleep -Milliseconds $Ms
}

<#
    Taps a control found by its accessibility label.

    Same approach as the screenshot script: every control in the app carries an
    accessibilityLabel, so the tree is the source of truth rather than a coordinate table that
    goes stale the first time a layout changes.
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
            $escaped = [regex]::Escape($Match)
            $a = [regex]::Match($xml, '<node[^>]*?(?:content-desc|text)="([^"]*' + $escaped +
                                      '[^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')
            if ($a.Success) {
                $x = ([int]$a.Groups[2].Value + [int]$a.Groups[4].Value) / 2
                $y = ([int]$a.Groups[3].Value + [int]$a.Groups[5].Value) / 2
                Invoke-Adb shell input tap ([int]$x) ([int]$y) | Out-Null
                Wait-Frame
                return $true
            }
            $b = [regex]::Match($xml, '<node[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"[^>]*?(?:content-desc|text)="([^"]*' +
                                      $escaped + '[^"]*)"')
            if ($b.Success) {
                $x = ([int]$b.Groups[1].Value + [int]$b.Groups[3].Value) / 2
                $y = ([int]$b.Groups[2].Value + [int]$b.Groups[4].Value) / 2
                Invoke-Adb shell input tap ([int]$x) ([int]$y) | Out-Null
                Wait-Frame
                return $true
            }
        }
        Start-Sleep -Milliseconds 500
    }
    Write-Warning "Could not find '$Match' — continuing."
    return $false
}

# Advances the story by tapping the prose panel, which is always in the lower third.
function Advance {
    param([int] $Times = 1, [int] $Ms = 1500)
    for ($i = 0; $i -lt $Times; $i++) {
        Invoke-Adb shell input tap 540 1500 | Out-Null
        Start-Sleep -Milliseconds $Ms
    }
}

Write-Host "Preparing..."
Invoke-Adb shell settings put global airplane_mode_on 1 | Out-Null
Invoke-Adb shell wm size 1080x1920 | Out-Null
Invoke-Adb shell wm density 420 | Out-Null

# Clean save, so the recording always shows the same first-run experience.
Invoke-Adb shell pm clear $package | Out-Null
Invoke-Adb shell am start -n $activity | Out-Null
Wait-Frame 4000

Write-Host "Recording (about 150 seconds)..."
Invoke-Adb shell rm -f /sdcard/demo.mp4 | Out-Null

# Started as a background job so the script can drive the UI while it records.
$recorder = Start-Job -ScriptBlock {
    param($adb)
    & $adb shell screenrecord --bit-rate 6000000 --size 720x1280 --time-limit 170 /sdcard/demo.mp4
} -ArgumentList $adb

Start-Sleep -Seconds 2

try {
    # Menu
    Wait-Frame 2500

    # Character creation — show the portrait actually changing.
    Tap-Label "Begin" | Out-Null
    Wait-Frame 2000
    Tap-Label "Randomise appearance" | Out-Null
    Wait-Frame 1400
    Tap-Label "Randomise appearance" | Out-Null
    Wait-Frame 1400
    Tap-Label "Chestnut" | Out-Null
    Tap-Label "Curls" | Out-Null
    Wait-Frame 1200

    # Into the story: the cold open plays here.
    Tap-Label "Wake up" | Out-Null
    Wait-Frame 6000

    # The opening beats and the first choice.
    Advance -Times 2 -Ms 2200
    Wait-Frame 1500
    Tap-Label "Check your pockets" | Out-Null
    Advance -Times 4 -Ms 2000

    # Ellis, and the relationship choice.
    Advance -Times 3 -Ms 1900
    Tap-Label "Take his hand" | Out-Null
    Advance -Times 3 -Ms 1900

    # The diary, with a collected entry in it.
    Tap-Label "Open diary" | Out-Null
    Wait-Frame 2200
    Tap-Label "Show filters" | Out-Null
    Wait-Frame 1800
    Tap-Label "Go back" | Out-Null
    Wait-Frame 1500

    # Chapters and characters.
    Tap-Label "Chapter 1" | Out-Null
    Wait-Frame 1500
    Tap-Label "Chapters" | Out-Null
    Wait-Frame 2200
    Tap-Label "Go back" | Out-Null
    Tap-Label "Characters" | Out-Null
    Wait-Frame 2000
    Tap-Label "Ellis Vance" | Out-Null
    Wait-Frame 2500

    # Settings, ending on the privacy statement.
    Tap-Label "Go back" | Out-Null
    Tap-Label "Settings" | Out-Null
    Wait-Frame 2500
    Invoke-Adb shell input swipe 540 1400 540 500 600 | Out-Null
    Wait-Frame 2500
}
finally {
    Write-Host "Finishing the recording..."
    # Wait for screenrecord to exit on its own: killing it truncates the file into something no
    # player will open.
    Wait-Job $recorder -Timeout 200 | Out-Null
    Receive-Job $recorder -ErrorAction SilentlyContinue | Out-Null
    Remove-Job $recorder -Force -ErrorAction SilentlyContinue

    Start-Sleep -Seconds 3
    $size = (Invoke-Adb shell stat -c %s /sdcard/demo.mp4) -join ''
    if ($size -and [int]$size -gt 100000) {
        Invoke-Adb pull /sdcard/demo.mp4 $outFile | Out-Null
        Write-Host ("Demo written: {0} ({1} MB)" -f $outFile, [math]::Round((Get-Item $outFile).Length / 1MB, 1))
    } else {
        Write-Warning "screenrecord produced nothing usable."
    }

    Invoke-Adb shell wm size reset 2>&1 | Out-Null
    Invoke-Adb shell wm density reset 2>&1 | Out-Null
    Invoke-Adb shell settings put global airplane_mode_on 0 2>&1 | Out-Null
}
