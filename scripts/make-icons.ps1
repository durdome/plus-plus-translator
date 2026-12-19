# Generates dark-themed PNG icons for the Plus + Plus extension (16, 32, 48, 128).
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\make-icons.ps1

Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'icons'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Get-RoundedPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function Pick-FontFamily([string[]]$names) {
  $installed = New-Object System.Drawing.Text.InstalledFontCollection
  $set = @{}
  foreach ($f in $installed.Families) { $set[$f.Name] = $true }
  foreach ($n in $names) { if ($set.ContainsKey($n)) { return $n } }
  return 'Segoe UI'
}

$cjk = Pick-FontFamily @('Microsoft YaHei UI', 'Microsoft YaHei', 'MS Gothic', 'Yu Gothic', 'SimSun', 'Segoe UI')
$wen = [string][char]0x6587  # 文

foreach ($size in @(16, 32, 48, 128)) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)

  $w = [float]$size
  $radius = [float]($size * 0.24)
  $path = Get-RoundedPath 0 0 $w $w $radius
  $rect = New-Object System.Drawing.RectangleF(0, 0, $w, $w)

  # Тёмный градиент: глубокий синий -> почти чёрный
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect,
    [System.Drawing.ColorTranslator]::FromHtml('#223A7A'),
    [System.Drawing.ColorTranslator]::FromHtml('#0A0F1E'),
    55
  )
  $g.FillPath($brush, $path)
  $brush.Dispose()

  # Тонкая светло-синяя обводка для контраста на тёмной панели браузера
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(110, 120, 155, 255), [float]([Math]::Max(1.0, $size * 0.035)))
  $inset = [float]($size * 0.018)
  $border = Get-RoundedPath $inset $inset ($w - $inset * 2) ($w - $inset * 2) ($radius - $inset)
  $g.DrawPath($pen, $border)
  $pen.Dispose(); $border.Dispose(); $path.Dispose()

  $fontA = New-Object System.Drawing.Font('Segoe UI', [float]($size * 0.50), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $fontB = New-Object System.Drawing.Font($cjk, [float]($size * 0.34), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $white = [System.Drawing.Brushes]::White
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center

  $pA = New-Object System.Drawing.PointF([float]($size * 0.34), [float]($size * 0.55))
  $pB = New-Object System.Drawing.PointF([float]($size * 0.67), [float]($size * 0.33))
  $g.DrawString('A', $fontA, $white, $pA, $sf)
  if ($size -ge 16) {
    $g.DrawString($wen, $fontB, $white, $pB, $sf)
  }

  $file = Join-Path $outDir ("icon{0}.png" -f $size)
  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  $fontA.Dispose(); $fontB.Dispose(); $sf.Dispose()
}

Write-Output "Dark icons written to $outDir (CJK font: $cjk)"
