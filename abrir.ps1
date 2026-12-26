# Liga o banco local e abre o sistema em http://localhost:5180 (Ctrl+C para fechar)
$env:Path += ";C:\Program Files\dotnet"
Set-Location $PSScriptRoot
.\banco.ps1 ligar
Write-Host "Abra http://localhost:5180. O login de teste esta em .local\login-de-teste.txt"
dotnet run --project src/Plataforma.Web
