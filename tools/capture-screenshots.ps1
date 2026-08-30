<#
    Captures the Play Store screenshots from the release build running on a connected device.

    These are not mock-ups. The script drives the real signed APK and pulls the frames, because
    Play rejects listings whose screenshots do not match the shipped UI — and a mock-up is the
    first thing to stop matching.

    Five things this handles that a naive script does not:

      1. The display is forced to 1080x1920 at density 420. Every current phone is 20:9, which is
         2.22:1 and over Play's 2:1 aspect limit for phone screenshots. Forcing the size also makes
         the coordinate table below deterministic. The original size is restored in `finally`,
         including on failure.

      2. SystemUI demo mode fixes the clock at 00:13 — the time the whole game is about — pins the
         battery to 100% and hides the network icons. A listing screenshot with a 14% battery and a
         Wi-Fi warning triangle looks like somebody's phone rather than a product.

      3. Text speed is set to Instant before the playthrough. That makes every tap advance exactly
         one node instead of racing the typewriter, and it means each captured frame shows a full
         paragraph rather than a half-revealed one.

      4. Taps use a coordinate table rather than the accessibility tree. `uiautomator dump`
         requires the UI to reach an idle state, and this app animates continuously — rain, fog and
         a slow background drift — so the dump never succeeds. Since the script forces the
         resolution itself, fixed coordinates are the reliable option here, not the fragile one.

      5. The device-side file is deleted before every capture and its size checked after. `adb pull`
         will happily report success while writing nothing.

    Usage:
        npm run shots

    Requires: the release APK installed on a connected device or emulator.
#>

$ErrorActionPreference = 'Stop'

$adb = "C:\Android\Sdk\platform-tools\adb.exe"
$package = "com.aftermidnight.novel"
$activity = "$package/.MainActivity"

# Resolved to an absolute path: `adb pull` will not write to a destination containing `..`,
# and it reports success on stdout while doing nothing.
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$out = Join-Path $root 'store\screenshots'
New-Item -ItemType Directory -Force -Path $out | Out-Null

<#
    Tap targets, valid at the 1080x1920 / density 420 this script forces.

    The menu is bottom-aligned, so Characters, Diary and Settings sit in the same place whether or
    not a save exists; only the primary action above them moves.
#>
$Targets = @{
    MenuBegin      = @(540, 1271)   # no save yet
    MenuChapters   = @(540, 1271)   # the same slot once a save exists
    MenuCharacters = @(288, 1444)
    MenuDiary      = @(790, 1444)
    MenuSettings   = @(540, 1618)

    HeaderBack     = @(98, 178)
    SpeedInstant   = @(700, 547)

    CreatorConfirm = @(540, 1660)   # after scrolling to the bottom

    StoryPanel     = @(540, 1600)
    StoryDiary     = @(827, 154)
    StoryToMenu    = @(135, 154)

    Choice1        = @(540, 1429)
    Choice2        = @(540, 1587)
    Choice3        = @(540, 1746)

    DiaryFilters   = @(1000, 178)
}

<#
    Runs adb with an explicit argument array.

    Not a params-style wrapper: PowerShell binds a leading `-p`, `-e` or `-c` to its own common
    parameters and either fails or silently swallows the switch before adb runs. Splatting an
    array at the executable skips parameter binding altogether.
#>
function Adb {
    # Not named $Args: that is an automatic variable, and shadowing it makes the splat pass
    # nothing at all while still appearing to succeed.
    param([string[]] $Arguments)
    & $adb @Arguments
}

<#
    Runs one shell command on the device, passed as a single argument.

    Device-side stderr is discarded and never escalated: with $ErrorActionPreference = 'Stop', a
    native command writing to stderr would abort the whole capture over something harmless.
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
    param([string] $Name, [int] $Ms = 1500)
    $point = $Targets[$Name]
    if (-not $point) { throw "No tap target named '$Name'." }
    Sh "input tap $($point[0]) $($point[1])" | Out-Null
    Start-Sleep -Milliseconds $Ms
}

<#
    Advances the story by one node.

    Paced at three seconds. A tap arriving sooner is dropped: the scene cross-dissolve, the panel's
    own press animation and the save write all overlap, and during that window the pressable does
    not respond. A faster loop silently advances fewer nodes than it appears to, which is how an
    earlier run reached only two nodes out of twelve taps.
#>
function Step-Story {
    $point = $Targets['StoryPanel']
    Sh "input tap $($point[0]) $($point[1])" | Out-Null
    Start-Sleep -Milliseconds 3000
}

<# Byte size of the previous capture, used to catch a run that never left one screen. #>
$script:LastShotSize = 0

function Get-Shot {
    param([string] $Name)

    Sh 'rm -f /sdcard/shot.png' | Out-Null
    Sh 'screencap -p /sdcard/shot.png' | Out-Null

    # `screencap` can fail on the device and the failure is silent from here, so the file is
    # checked for a plausible size before it is pulled.
    $size = (Sh 'stat -c %s /sdcard/shot.png') -join ''
    if (-not $size -or [int]$size -lt 10000) {
        throw "screencap produced nothing for $Name"
    }

    # An identical byte count means the screen did not change since the last capture — a tap
    # missed, or the app is stuck. A previous run silently produced nine copies of the splash
    # screen and reported success for all of them, which is exactly what this prevents.
    if ([int]$size -eq $script:LastShotSize) {
        throw "$Name is byte-identical to the previous capture — the screen did not change."
    }
    $script:LastShotSize = [int]$size

    $target = Join-Path $out "$Name.png"
    Adb @('pull', '/sdcard/shot.png', $target) | Out-Null
    if (-not (Test-Path $target)) { throw "adb pull wrote nothing for $Name" }
    Write-Host ("  {0,-30} {1} KB" -f "$Name.png", [math]::Round((Get-Item $target).Length / 1KB))
}

<#
    Waits for the app to finish launching.

    The splash screen is a static image, so it produces byte-identical screencaps. The menu behind
    it has falling rain, which never does. Two differing frames in a row is therefore a reliable
    signal that the app is live, and it beats guessing at a fixed sleep on a cold start.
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

try {
    Write-Host "Preparing the device..."

    # Airplane mode: the whole claim of this app is that it needs no connection, so the
    # screenshots are taken with no connection.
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

    # Start from a clean save so the run is reproducible. The app is stopped first: clearing the
    # data of a running process and immediately restarting it races, and the launch can wedge on
    # the splash screen.
    Sh "am force-stop $package" | Out-Null
    Start-Sleep -Milliseconds 1200
    Sh "pm clear $package" | Out-Null
    Start-Sleep -Milliseconds 1500
    Sh "am start -n $activity" | Out-Null
    Wait-ForApp

    Write-Host "Capturing..."

    # 1 — the menu on first launch
    Get-Shot "01-menu"

    # Set the text reveal to Instant so the playthrough below is deterministic.
    Tap MenuSettings 2500
    Tap SpeedInstant 1200
    Tap HeaderBack 2500

    # 2 — the character creator
    Tap MenuBegin 2500
    Get-Shot "02-creator"

    # 3 — the opening scene, once the cold open has resolved
    for ($i = 0; $i -lt 3; $i++) {
        Sh 'input swipe 540 1600 540 400 400' | Out-Null
        Start-Sleep -Milliseconds 900
    }
    Tap CreatorConfirm 11000
    Tap StoryPanel 1800
    Get-Shot "03-story-opening"

    # 4 — the first choice
    Tap StoryPanel 1500
    Tap StoryPanel 1500
    Tap StoryPanel 2500
    Get-Shot "04-choice"

    # 5 — take the branch that finds the ticket, then read the diary
    Tap Choice2 2000
    Tap StoryPanel 1500
    Tap StoryPanel 1500
    Tap StoryDiary 2500
    Get-Shot "05-diary"

    # 6 — the diary's filters, which is where the search and filter requirement lives
    Tap DiaryFilters 2000
    Get-Shot "06-diary-filters"

    # 7 — chapter select
    Tap HeaderBack 2000
    Tap StoryToMenu 2500
    Tap MenuChapters 2500
    Get-Shot "07-chapters"

    # 8 — characters and relationships
    Tap HeaderBack 2000
    Tap MenuCharacters 2500
    Get-Shot "08-characters"

    # 9 — settings, including the privacy statement
    Tap HeaderBack 2000
    Tap MenuSettings 2500
    Get-Shot "09-settings"

    Write-Host ""
    Write-Host "Screenshots written to store\screenshots"
}
finally {
    Write-Host "Restoring the device..."
    Sh 'am broadcast -a com.android.systemui.demo -e command exit' | Out-Null
    Sh 'wm size reset' | Out-Null
    Sh 'wm density reset' | Out-Null
    Sh 'settings put global airplane_mode_on 0' | Out-Null
}
