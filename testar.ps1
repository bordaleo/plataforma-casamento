# Roda todos os testes: os do servidor e os do site. O banco local precisa estar ligado: .\banco.ps1 ligar
$env:Path += ";C:\Program Files\dotnet"
foreach ($p in 'dotnet', 'node') { if (-not (Get-Command $p -ErrorAction SilentlyContinue)) { Write-Host "Falta o programa $p neste computador. Nada foi testado." -ForegroundColor Red; exit 1 } }
$servidor = $site = 1   # só vira zero quando os testes rodam e passam
Push-Location $PSScriptRoot
try {
  dotnet test tests/Plataforma.Testes -m:2 -v q --nologo -p:BaseOutputPath="$PSScriptRoot/.local/saida/"
  $servidor = $LASTEXITCODE
  Set-Location web
  node --test
  $site = $LASTEXITCODE
} finally { Pop-Location }
if ($servidor -ne 0 -or $site -ne 0) { Write-Host 'Algum teste falhou. Veja acima.' -ForegroundColor Red; exit 1 }
Write-Host 'Tudo certo.' -ForegroundColor Green
