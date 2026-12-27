# Roda todos os testes: os do servidor e os do site. O banco local precisa estar ligado: .\banco.ps1 ligar
$env:Path += ";C:\Program Files\dotnet"
Push-Location $PSScriptRoot
try {
  dotnet test tests/Plataforma.Testes -m:2 -v q --nologo -p:BaseOutputPath="$PSScriptRoot/.local/saida/"
  $servidor = $LASTEXITCODE
  Set-Location web
  node --test
  $site = $LASTEXITCODE
} finally { Pop-Location }
if ($servidor -or $site) { Write-Host 'Algum teste falhou. Veja acima.' -ForegroundColor Red; exit 1 }
Write-Host 'Tudo certo.' -ForegroundColor Green
