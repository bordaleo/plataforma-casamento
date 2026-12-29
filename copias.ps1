<#
Cópias de segurança do banco do site, neste computador. A cópia tem dados de pessoas: a pasta fica fora do projeto e nunca vai para o GitHub.

  .\copias.ps1 -Preparar    pede o endereço do banco uma vez, faz a primeira cópia e liga a rotina diária
  .\copias.ps1              o que a rotina faz: apaga as cópias velhas e faz uma nova a cada 7 dias
  .\copias.ps1 -Agora       faz uma cópia já, por exemplo antes de publicar
  .\copias.ps1 -Desligar    desliga a rotina; as cópias ficam
#>
param([switch]$Preparar, [switch]$Agora, [switch]$Desligar, [string]$Pasta = (Join-Path $env:USERPROFILE 'copias-daqui-ao-altar'))
$ErrorActionPreference = 'Stop'
$tarefa = 'Daqui ao Altar - copias do banco'
$segredo = Join-Path $Pasta 'endereco.txt'
# A página de privacidade promete 30 dias. A folga cobre um computador desligado por uma semana.
$viveDias = 21; $cadaDias = 7

if ($Desligar) { Unregister-ScheduledTask -TaskName $tarefa -Confirm:$false; ('A rotina foi desligada. As cópias que existem não saem mais sozinhas: apague a pasta ' + $Pasta + ' em até uma semana, para cumprir os 30 dias da página de privacidade.'); return }

function Find-Programa([string]$nome) {
    $achado = Get-ChildItem (Join-Path $env:ProgramFiles 'PostgreSQL') -Directory -ErrorAction SilentlyContinue | Sort-Object { [int]($_.Name -replace '\D', '0') } -Descending |
        ForEach-Object { Join-Path $_.FullName "bin\$nome.exe" } | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $achado) { throw "Falta o PostgreSQL neste computador: não achei o $nome." }
    $achado
}
function Get-Copias { @(Get-ChildItem $Pasta -File -Filter 'banco-*.dump' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^banco-\d{8}-\d{6}\.dump$' }) }
function Get-Listas { @(Get-ChildItem $Pasta -File -Filter 'contas-*.txt' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^contas-\d{8}-\d{6}\.txt$' }) }
function Get-Dia($arquivo) { [datetime]::ParseExact($arquivo.BaseName.Split('-', 2)[1], 'yyyyMMdd-HHmmss', $null) }
function Write-Resultado([string]$texto) { Set-Content (Join-Path $Pasta 'ultimo-resultado.txt') "$(Get-Date -Format 'dd/MM/yyyy HH:mm') - $texto" -Encoding UTF8; $texto }
# O endereço vai para os programas pelo ambiente: na linha de comando, a senha apareceria na lista de processos.
function Set-Banco([string]$endereco) {
    $u = $null
    if (-not [uri]::TryCreate($endereco.Trim(), 'Absolute', [ref]$u) -or $u.Scheme -notin 'postgresql', 'postgres' -or $u.UserInfo -notmatch ':') { throw 'Isto não é o endereço do banco. Ele começa com postgresql://' }
    $quem = $u.UserInfo.Split(':', 2)
    $env:PGHOST = $u.Host -replace '-pooler\.', '.'   # a cópia precisa da ligação direta do Neon
    $env:PGPORT = $(if ($u.Port -gt 0) { $u.Port } else { 5432 })
    $env:PGUSER = [uri]::UnescapeDataString($quem[0]); $env:PGPASSWORD = [uri]::UnescapeDataString($quem[1]); $env:PGDATABASE = [uri]::UnescapeDataString($u.AbsolutePath.Trim('/'))
    $env:PGSSLMODE = $(if ($u.Host -in 'localhost', '127.0.0.1') { 'prefer' } else { 'require' })
    $env:PGCHANNELBINDING = $(if ($u.Query -match 'channel_binding=require') { 'require' } else { 'prefer' })
    $env:PGCONNECT_TIMEOUT = '40'
    $env:LC_MESSAGES = 'C'   # mensagens sem acento: o Windows PowerShell os troca
}
function Invoke-Programa([string]$nome, [string[]]$opcoes, [string]$entrada = '') {
    $antes = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try { $saida = $entrada | & (Find-Programa $nome) @opcoes 2>&1 | ForEach-Object { "$_" }; $codigo = $LASTEXITCODE } finally { $ErrorActionPreference = $antes }
    if ($codigo -ne 0) { throw "$nome não terminou: $(($saida | Out-String).Trim())" }
    $saida
}
function New-Copia {
    $destino = Join-Path $Pasta "banco-$(Get-Date -Format 'yyyyMMdd-HHmmss').dump"
    try {
        Invoke-Programa 'pg_dump' @('--no-password', '-Fc', '-f', "$destino.parcial") | Out-Null
        Invoke-Programa 'pg_restore' @('--list', "$destino.parcial") | Out-Null   # uma cópia que não abre não conta como cópia
        Move-Item "$destino.parcial" $destino
    } finally { Remove-Item "$destino.parcial" -ErrorAction SilentlyContinue }
    $destino
}
function Save-Contas {
    # Quem está numa cópia e não está na lista apagou a conta depois dela. Uma lista por vez, com a hora: se o banco estragar, as de antes continuam boas.
    # O pedido vai pela entrada: na linha de comando, o Windows PowerShell perde as aspas.
    $ids = Invoke-Programa 'psql' @('--no-password', '-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-f', '-') 'select "Id" from "AspNetUsers" order by 1;'
    Set-Content (Join-Path $Pasta "contas-$(Get-Date -Format 'yyyyMMdd-HHmmss').txt") $ids -Encoding ASCII
}

New-Item -ItemType Directory -Force $Pasta | Out-Null
try {
    if ($Preparar) {
        $lido = Read-Host 'Cole o endereço do banco (começa com postgresql://) e aperte Enter. Ele não aparece na tela' -AsSecureString
        Set-Banco ([Net.NetworkCredential]::new('', $lido).Password)
        Save-Contas
        New-Copia | Out-Null
        ConvertFrom-SecureString $lido | Set-Content $segredo -Encoding ASCII   # só esta pessoa, neste computador, consegue abrir
        $roteiro = Join-Path $Pasta 'copias.ps1'
        if ($PSCommandPath -ne $roteiro) { Copy-Item $PSCommandPath $roteiro -Force }
        $acao = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$roteiro`" -Pasta `"$Pasta`""
        $quando = @((New-ScheduledTaskTrigger -Daily -At '12:30'), (New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"))
        $regras = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
        Register-ScheduledTask -TaskName $tarefa -Action $acao -Trigger $quando -Settings $regras -Force | Out-Null
        Write-Resultado "Pronto: a primeira cópia foi feita e a rotina está ligada. Tudo fica em $Pasta"
        return
    }
    # Apagar vem primeiro e não depende do banco: o prazo prometido vale mesmo sem internet.
    foreach ($c in @(Get-Copias) + @(Get-Listas)) { if ((Get-Date) - (Get-Dia $c) -gt [timespan]::FromDays($viveDias)) { Remove-Item $c.FullName } }
    Get-ChildItem $Pasta -File -Filter 'banco-*.dump.parcial' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-1) } | Remove-Item   # sobra de uma cópia interrompida
    if (-not (Test-Path $segredo)) { throw 'Falta preparar: rode com -Preparar.' }
    Set-Banco ([Net.NetworkCredential]::new('', (Get-Content $segredo | ConvertTo-SecureString)).Password)
    Save-Contas
    $ultima = Get-Copias | Sort-Object Name | Select-Object -Last 1
    if ($Agora -or -not $ultima -or (Get-Date) - (Get-Dia $ultima) -ge [timespan]::FromDays($cadaDias)) { New-Copia | Out-Null; Write-Resultado "Cópia nova feita. São $((Get-Copias).Count) na pasta." }
    else { Write-Resultado "Nada a fazer: a última cópia é de $((Get-Dia $ultima).ToString('dd/MM/yyyy'))." }
} catch {
    Write-Resultado "NÃO DEU: $($_.Exception.Message)" | Out-Null
    # A rotina roda escondida: depois de dias sem cópia, avisa na tela.
    $ultima = Get-Copias | Sort-Object Name | Select-Object -Last 1
    if (-not $Preparar -and -not $Agora -and [Environment]::UserInteractive -and (-not $ultima -or (Get-Date) - (Get-Dia $ultima) -gt [timespan]::FromDays($cadaDias + 3))) {
        (New-Object -ComObject WScript.Shell).Popup("As cópias de segurança do Daqui ao Altar pararam. O motivo está em ultimo-resultado.txt, na pasta $Pasta", 120, 'Daqui ao Altar', 48) | Out-Null
    }
    throw
} finally {
    # Quem roda isto na própria janela não pode ficar com ela ligada ao banco do site.
    Remove-Item Env:PGHOST, Env:PGPORT, Env:PGUSER, Env:PGPASSWORD, Env:PGDATABASE, Env:PGSSLMODE, Env:PGCHANNELBINDING, Env:PGCONNECT_TIMEOUT, Env:LC_MESSAGES -ErrorAction SilentlyContinue
}
