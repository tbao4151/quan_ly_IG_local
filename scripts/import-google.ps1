param([Parameter(Mandatory=$true)][string]$Path)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$file = (Resolve-Path -LiteralPath $Path).Path
if ($file.StartsWith((Split-Path $PSScriptRoot -Parent) + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Keep credentials outside this repository.' }
$key = [IO.File]::ReadAllText($file) | ConvertFrom-Json
if ($key.type -ne 'service_account' -or !$key.client_email -or !$key.private_key) { throw 'Expected service account JSON.' }
$config = Join-Path $env:LOCALAPPDATA 'FlowerCRM\config'
New-Item -ItemType Directory -Force -Path $config | Out-Null
$data = @{type=$key.type;client_email=$key.client_email;private_key=$key.private_key} | ConvertTo-Json -Compress
$protected = [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($data),$null,'CurrentUser')
[IO.File]::WriteAllBytes((Join-Path $config 'google.dpapi'),$protected)
Write-Output 'Protected for this Windows user. Restart Flower CRM.'
