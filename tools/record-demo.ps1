<#
    Records an end-to-end screen capture of the game running on a connected device.

    This is the deliverable the brief calls a "screen-recording of the app running end-to-end", so
    it drives the real signed build through a real playthrough rather than a scripted highlight
    reel: menu, character creation, the cold open, a branching choice, meeting Ellis, the diary,
    the relationship screen, chapter select and settings.

    Constraints worth knowing about:

      * `adb shell screenrecord` caps at 180 seconds per file and records no audio. The run below
        is paced to fit inside that.
      * The recording only flushes when `screenrecord` exits cleanly, so the script waits for it
        rather than killing it. A killed capture is a truncated file no player will open.
      * Story taps are paced at three seconds. A tap arriving sooner is dropped — the scene
        cross-dissolve, the panel's press animation and the save write overlap, and the pressable
        does not respond during that window.
      * Taps use a coordinate table rather than the accessibility tree: this app animates
        continuously, so `uiautomator dump` never reaches the idle state it requires.

    Usage:
        npm run demo

    Requires: the release APK installed on a connected device or emulator.
#>

$ErrorActionPreference = 'Stop'

$adb = "C:\Android\Sdk\platform-tools\adb.exe"
$package = "com.aftermidnight.novel"
$activity = "$package/.MainActivity"

# Resolved to an absolute path: `adb pull` will not write to a destination containing `..`.
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$outDir = Join-Path $root 'release'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outFile = Join-Path $outDir 'AfterMidnight-demo.mp4'

<# Tap targets, valid at the 1080x1920 / density 420 this script forces. #>
$Targets = @{
    MenuBegin      = @(540, 1271)
    MenuChapters   = @(540, 1271)   # the same slot once a save exists
    MenuCharacters = @(288, 1444)
    MenuDiary      = @(790, 1444)
    MenuSettings   = @(540, 1618)

    HeaderBack     = @(98, 178)
    CreatorShuffle = @(1005, 185)
    CreatorConfirm = @(540, 1660)

    StoryPanel     = @(540, 1600)
    StoryDiary     = @(827, 154)
    StoryToMenu    = @(135, 154)

    Choice1        = @(540, 1429)
    Choice2        = @(540, 1587)
    Choice3        = @(540, 1746)

    DiaryFilters   = @(1000, 178)
}

function Adb {
    # Not named $Args: that is an automatic variable, and shadowing it makes the splat pass
    # nothing at all while still appearing to succeed.
    param([string[]] $Arguments)
    & $adb @Arguments
}

<#
    Runs one shell command on the device, passed as a single argument.

    Device-side stderr is discarded and never escalated: with $ErrorActionPreference = 'Stop', a
    native command writing to stderr would abort the whole recording over something harmless.
#>
function Sh {
    param([string] $Command)
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $adb @('shell', $Command) 2>$null
    } finally {
        $ErrorActionPreference = $previous
    }
}

function Tap {
    param([string] $Name, [int] $Ms = 1600)
    $point = $Targets[$Name]
    if (-not $point) { throw "No tap target named '$Name'." }
    Sh "input tap $($point[0]) $($point[1])" | Out-Null
    Start-Sleep -Milliseconds $Ms
}

# Advances the story by one node, at the cadence the panel actually accepts.
function Step-Story {
    param([int] $Times = 1)
    for ($i = 0; $i -lt $Times; $i++) {
        $point = $Targets['StoryPanel']
        Sh "input tap $($point[0]) $($point[1])" | Out-Null
        Start-Sleep -Milliseconds 3000
    }
}

<#
    Waits for the app to finish launching.

    The splash is a static image and produces byte-identical screencaps; the menu behind it has
    falling rain and never does. Two differing frames means the app is live.
#>
function Wait-ForApp {
    param([int] $TimeoutSeconds = 45)

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    $previous = ''
    while ((Get-Date) -lt $deadline) {
        Sh 'screencap -p /sdcard/probe.png' | Out-Null
        $size = ((Sh 'stat -c %s /sdcard/probe.png') -join '').Trim()
        if ($size -and $previous -and $size -ne $previous) {
            Start-Sleep -Milliseconds 800
            return
        }
        $previous = $size
        Start-Sleep -Milliseconds 1200
    }
    throw "The app did not reach an animated screen within $TimeoutSeconds seconds."
}

Write-Host "Preparing the device..."
Sh 'settings put global airplane_mode_on 1' | Out-Null
Sh 'wm size 1080x1920' | Out-Null
Sh 'wm density 420' | Out-Null

# A clean status bar, with the clock at the time the game is named after.
Sh 'settings put global sysui_demo_allowed 1' | Out-Null
Sh 'am broadcast -a com.android.systemui.demo -e command enter' | Out-Null
Sh 'am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0013' | Out-Null
Sh 'am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false' | Out-Null
Sh 'am broadcast -a com.android.systemui.demo -e command network -e wifi hide -e mobile hide' | Out-Null
Sh 'am broadcast -a com.android.systemui.demo -e command notifications -e visible false' | Out-Null

# Clean save, so the recording always shows the same first-run experience. The app is stopped
# first: clearing a running process and immediately restarting it races, and the launch can wedge
# on the splash screen.
Sh "am force-stop $package" | Out-Null
Start-Sleep -Milliseconds 1200
Sh "pm clear $package" | Out-Null
Start-Sleep -Milliseconds 1500
Sh "am start -n $activity" | Out-Null
Wait-ForApp

Write-Host "Recording..."
Sh 'rm -f /sdcard/demo.mp4' | Out-Null

# Started as a background job so the script can drive the UI while it records.
$recorder = Start-Job -ScriptBlock {
    param($adbPath)
    & $adbPath @('shell', 'screenrecord --bit-rate 6000000 --size 720x1280 --time-limit 170 /sdcard/demo.mp4')
} -ArgumentList $adb

Start-Sleep -Seconds 3

try {
    # The menu, and the title.
    Start-Sleep -Milliseconds 3500

    # Character creation — show the portrait actually responding to the choices.
    Tap MenuBegin 2500
    Tap CreatorShuffle 1600
    Tap CreatorShuffle 1600
    Start-Sleep -Milliseconds 1500

    # Scroll through the option rows, then start the story.
    for ($i = 0; $i -lt 3; $i++) {
        Sh 'input swipe 540 1600 540 500 500' | Out-Null
        Start-Sleep -Milliseconds 1100
    }
    Tap CreatorConfirm 10000

    # The opening beats, the first choice, and the branch that finds the ticket.
    Step-Story -Times 3
    Start-Sleep -Milliseconds 1500
    Tap Choice2 2500

    # Play on until Ellis appears and offers his hand.
    Step-Story -Times 8
    Start-Sleep -Milliseconds 1200
    Tap Choice1 2500
    Step-Story -Times 2

    # The diary, with entries collected along the way.
    Tap StoryDiary 3000
    Tap DiaryFilters 2500
    Sh 'input swipe 540 1400 540 700 600' | Out-Null
    Start-Sleep -Milliseconds 2500

    # Characters and relationships.
    Tap HeaderBack 2000
    Tap StoryToMenu 2500
    Tap MenuCharacters 3000

    # Chapter select.
    Tap HeaderBack 2000
    Tap MenuChapters 3000

    # Settings, ending on the privacy statement.
    Tap HeaderBack 2000
    Tap MenuSettings 2500
    Sh 'input swipe 540 1500 540 400 600' | Out-Null
    Start-Sleep -Milliseconds 2000
    Sh 'input swipe 540 1500 540 400 600' | Out-Null
    Start-Sleep -Milliseconds 3000
}
finally {
    Write-Host "Finishing the recording..."
    # Waited out rather than killed: screenrecord only flushes the file when it exits on its own.
    Wait-Job $recorder -Timeout 210 | Out-Null
    Receive-Job $recorder -ErrorAction SilentlyContinue | Out-Null
    Remove-Job $recorder -Force -ErrorAction SilentlyContinue

    Start-Sleep -Seconds 3
    $size = ((Sh 'stat -c %s /sdcard/demo.mp4') -join '').Trim()
    if ($size -and [int]$size -gt 100000) {
        Adb @('pull', '/sdcard/demo.mp4', $outFile) | Out-Null
        if (Test-Path $outFile) {
            Write-Host ("Demo written: {0} ({1} MB)" -f $outFile, [math]::Round((Get-Item $outFile).Length / 1MB, 1))
        } else {
            Write-Warning "adb pull wrote nothing."
        }
    } else {
        Write-Warning "screenrecord produced nothing usable."
    }

    Sh 'am broadcast -a com.android.systemui.demo -e command exit' | Out-Null
    Sh 'wm size reset' | Out-Null
    Sh 'wm density reset' | Out-Null
    Sh 'settings put global airplane_mode_on 0' | Out-Null
}
