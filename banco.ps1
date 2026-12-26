# Liga ou desliga o banco local deste projeto (porta 5434).
# Ele e separado do PostgreSQL do Windows e dos outros projetos.
param([ValidateSet('ligar','desligar','estado')][string]$Acao = 'ligar')
$bin = 'C:\Program Files\PostgreSQL\18\bin'
$dados = Join-Path $PSScriptRoot '.local\pgdata'
$log = Join-Path $PSScriptRoot '.local\pg.log'
switch ($Acao) {
  'ligar' {
    & "$bin\pg_ctl.exe" -D $dados status | Out-Null
    if ($LASTEXITCODE -ne 0) { & "$bin\pg_ctl.exe" -D $dados -l $log -w start | Out-Null }
    & "$bin\pg_ctl.exe" -D $dados status | Select-Object -First 1
  }
  'desligar' { & "$bin\pg_ctl.exe" -D $dados -m fast -w stop }
  'estado'   { & "$bin\pg_ctl.exe" -D $dados status | Select-Object -First 1 }
}
