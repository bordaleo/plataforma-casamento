# Guarda as chaves deste projeto no user-secrets do .NET, fora do codigo e do git.
# Voce digita aqui; nada aparece na tela nem fica no historico. Enter em branco pula.
param([string[]]$Nomes = @('Cloudinary:Nuvem','Cloudinary:Chave','Cloudinary:Segredo','Brevo:ApiKey','Email:Remetente'))
$env:Path += ";C:\Program Files\dotnet"
Set-Location $PSScriptRoot
foreach ($nome in $Nomes) {
  $seguro = Read-Host "$nome" -AsSecureString
  $valor = (New-Object System.Net.NetworkCredential('', $seguro)).Password.Trim()
  if (-not $valor) { Write-Host "  pulado"; continue }
  @{ $nome = $valor } | ConvertTo-Json -Compress | dotnet user-secrets set --project src/Plataforma.Web | Out-Null
  if ($LASTEXITCODE -eq 0) { Write-Host "  guardado" } else { Write-Host "  ERRO: nao foi guardado" }
}
