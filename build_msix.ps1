# Build Script for Dwij's Speed Typing App MSIX Package
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$sourceDir = "C:\Users\mayur\.gemini\antigravity\scratch\wps_typing_app"
$targetDir = "C:\Users\mayur\Desktop\DwijGamesETC"
$packageStaging = "$targetDir\PackageStaging"
$assetsDir = "$packageStaging\Assets"

# Ensure directories exist
if (Test-Path $packageStaging) { Remove-Item -Recurse -Force $packageStaging }
New-Item -ItemType Directory -Force -Path $packageStaging | Out-Null
New-Item -ItemType Directory -Force -Path $assetsDir | Out-Null

Write-Output "1. Compiling Windows Launcher Executable (DwijSpeedTyping.exe)..."
$csSource = @"
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

namespace DwijSpeedTypingApp
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string htmlPath = Path.Combine(baseDir, "index.html");
                string edgePath = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";

                if (File.Exists(edgePath))
                {
                    ProcessStartInfo psi = new ProcessStartInfo(edgePath, "--app=\"file:///" + htmlPath.Replace('\\', '/') + "\"");
                    psi.UseShellExecute = false;
                    Process.Start(psi);
                }
                else
                {
                    Process.Start(new ProcessStartInfo(htmlPath) { UseShellExecute = true });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Error launching Dwij's Speed Typing App: " + ex.Message, "Dwij's Speed Typing App", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }
}
"@

$csFile = "$packageStaging\Program.cs"
$csSource | Out-File -FilePath $csFile -Encoding utf8
$cscPath = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$icoPath = "$sourceDir\app_icon.ico"
$exePath = "$packageStaging\DwijSpeedTyping.exe"

& $cscPath /target:winexe /out:$exePath /win32icon:$icoPath /r:System.Windows.Forms.dll /r:System.dll $csFile | Out-Null
Remove-Item $csFile -Force

Write-Output "2. Copying web application payload..."
Copy-Item "$sourceDir\index.html" "$packageStaging\"
Copy-Item "$sourceDir\style.css" "$packageStaging\"
Copy-Item "$sourceDir\app.js" "$packageStaging\"
Copy-Item "$sourceDir\app_icon.png" "$packageStaging\"
Copy-Item "$sourceDir\app_icon.ico" "$packageStaging\"

Write-Output "3. Generating Microsoft Store Visual Assets..."
$masterIcon = [System.Drawing.Bitmap]::FromFile("$sourceDir\app_icon.png")

function Create-AssetImage($width, $height, $outPath, $isWide = $false) {
    $bmp = New-Object System.Drawing.Bitmap $width, $height
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::FromArgb(255, 10, 14, 23))

    $iconDim = [Math]::Min($width, $height)
    if ($isWide) {
        $iconDim = [int]($height * 0.8)
    } else {
        $iconDim = [int]($iconDim * 0.82)
    }
    $x = ($width - $iconDim) / 2
    $y = ($height - $iconDim) / 2
    $g.DrawImage($masterIcon, [float]$x, [float]$y, [float]$iconDim, [float]$iconDim)
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

Create-AssetImage 44 44 "$assetsDir\Square44x44Logo.png"
Create-AssetImage 150 150 "$assetsDir\Square150x150Logo.png"
Create-AssetImage 310 150 "$assetsDir\Wide310x150Logo.png" $true
Create-AssetImage 50 50 "$assetsDir\StoreLogo.png"
Create-AssetImage 620 300 "$assetsDir\SplashScreen.png" $true

$masterIcon.Dispose()

Write-Output "4. Writing AppxManifest.xml..."
$manifestXml = @"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
         xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
         xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
         IgnorableNamespaces="uap rescap">
  <Identity Name="Dwij.SpeedTypingApp"
            ProcessorArchitecture="x64"
            Publisher="CN=Dwij"
            Version="1.0.0.0" />
  <Properties>
    <DisplayName>Dwij's Speed Typing App</DisplayName>
    <PublisherDisplayName>Dwij</PublisherDisplayName>
    <Logo>Assets\StoreLogo.png</Logo>
    <Description>Real-time typing speed test and game in Words Per Minute (WPM) with voice narration, interactive visual keyboard, and speed animals.</Description>
  </Properties>
  <Resources>
    <Resource Language="en-US" />
  </Resources>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.22621.0" />
  </Dependencies>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
  <Applications>
    <Application Id="App"
                 Executable="DwijSpeedTyping.exe"
                 EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="Dwij's Speed Typing App"
                          Description="Real-time typing speed test in WPM"
                          BackgroundColor="#0a0e17"
                          Square150x150Logo="Assets\Square150x150Logo.png"
                          Square44x44Logo="Assets\Square44x44Logo.png">
        <uap:DefaultTile Wide310x150Logo="Assets\Wide310x150Logo.png" ShortName="Speed Typing" />
        <uap:SplashScreen Image="Assets\SplashScreen.png" BackgroundColor="#0a0e17" />
      </uap:VisualElements>
    </Application>
  </Applications>
</Package>
"@
$manifestXml | Out-File -FilePath "$packageStaging\AppxManifest.xml" -Encoding utf8

Write-Output "5. Generating [Content_Types].xml..."
$contentTypesXml = @"
<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="xml" ContentType="application/vnd.ms-appx.manifest+xml" />
  <Default Extension="png" ContentType="image/png" />
  <Default Extension="ico" ContentType="image/x-icon" />
  <Default Extension="html" ContentType="text/html" />
  <Default Extension="css" ContentType="text/css" />
  <Default Extension="js" ContentType="application/javascript" />
  <Default Extension="exe" ContentType="application/x-msdownload" />
  <Override PartName="/AppxBlockMap.xml" ContentType="application/vnd.ms-appx.blockmap+xml" />
  <Override PartName="/AppxManifest.xml" ContentType="application/vnd.ms-appx.manifest+xml" />
</Types>
"@
[System.IO.File]::WriteAllText("$packageStaging\[Content_Types].xml", $contentTypesXml, [System.Text.Encoding]::UTF8)

Write-Output "6. Generating AppxBlockMap.xml..."
$files = Get-ChildItem -Path $packageStaging -Recurse -File | Where-Object { $_.Name -ne "AppxBlockMap.xml" }
$sha256 = [System.Security.Cryptography.SHA256]::Create()

$blockMapSb = New-Object System.Text.StringBuilder
$blockMapSb.AppendLine('<?xml version="1.0" encoding="UTF-8"?>') | Out-Null
$blockMapSb.AppendLine('<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">') | Out-Null

foreach ($f in $files) {
    $relPath = $f.FullName.Substring($packageStaging.Length + 1).Replace('\', '/')
    $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
    $hashBytes = $sha256.ComputeHash($bytes)
    $base64Hash = [Convert]::ToBase64String($hashBytes)

    $blockMapSb.AppendLine("  <File Name=""$relPath"" Size=""$($bytes.Length)"">") | Out-Null
    $blockMapSb.AppendLine("    <Block Hash=""$base64Hash""/>") | Out-Null
    $blockMapSb.AppendLine("  </File>") | Out-Null
}
$blockMapSb.AppendLine('</BlockMap>') | Out-Null
$blockMapSb.ToString() | Out-File -FilePath "$packageStaging\AppxBlockMap.xml" -Encoding utf8

Write-Output "7. Packing into MSIX archive (DwijSpeedTypingApp.msix)..."
$msixOutput = "$targetDir\DwijSpeedTypingApp.msix"
if (Test-Path $msixOutput) { Remove-Item -Force $msixOutput }

[System.IO.Compression.ZipFile]::CreateFromDirectory($packageStaging, $msixOutput, [System.IO.Compression.CompressionLevel]::Optimal, $false)

# Create an appx bundle / zip package copy as well for convenience
$zipOutput = "$targetDir\DwijSpeedTypingApp_Package.zip"
if (Test-Path $zipOutput) { Remove-Item -Force $zipOutput }
Copy-Item $msixOutput $zipOutput

Write-Output "SUCCESS! MSIX Package generated at: $msixOutput"
