# Roda todos os testes. O banco local precisa estar ligado: .\banco.ps1 ligar
$env:Path += ";C:\Program Files\dotnet"
dotnet test tests/Plataforma.Testes -m:2 -v q --nologo -p:BaseOutputPath="$PSScriptRoot/.local/saida/"
