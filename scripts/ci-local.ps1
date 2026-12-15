param(
  [ValidateSet('listar','validar','ejecutar')][string]$Modo = 'validar',
  [ValidateSet('todo','web','api','e2e','rapido')][string]$Grupo = 'todo',
  [string]$Api = "$PSScriptRoot/../../v2-api-finanzas",
  [string]$Imagen = 'catthehacker/ubuntu:act-24.04'
)
$ErrorActionPreference = 'Stop'
$web = (Resolve-Path "$PSScriptRoot/..").Path
$act = Join-Path $web '../.tools/act-0.2.99/act.exe'
if (!(Test-Path $act)) { $act = (Get-Command act -ErrorAction Stop).Source }
function EsperarDockerLinux {
  $desktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  $limite = [DateTime]::UtcNow.AddSeconds(120)
  $iniciando = $false
  do {
    $resultado = docker info --format '{{.OSType}}' 2>&1
    if ($LASTEXITCODE -eq 0) {
      if ($resultado -notcontains 'linux') { throw 'Selecciona contenedores Linux en Docker Desktop.' }
      Write-Host 'Docker Linux disponible.'
      return
    }
    if (($resultado -join ' ') -match 'permission denied while trying to connect|pipe.*access is denied') {
      throw "La terminal no tiene permiso para acceder al motor Docker. $resultado"
    }
    if (!$iniciando) {
      if ($env:DOCKER_HOST -and $env:DOCKER_HOST -notlike 'npipe:*') { throw "Docker no responde. $resultado" }
      if (!(Test-Path $desktop)) { throw "Docker Desktop no encontrado. $resultado" }
      if (!(Get-Process -Name 'Docker Desktop' -ErrorAction SilentlyContinue)) {
        Write-Host 'Iniciando Docker Desktop...'
        $proceso = Start-Process -FilePath $desktop -WindowStyle Hidden -PassThru
      }
      Write-Host 'Esperando el motor Linux hasta 120 segundos...'
      $iniciando = $true
    }
    Start-Sleep -Seconds 3
    if ($proceso -and $proceso.HasExited -and $proceso.ExitCode -ne 0 -and !(Get-Process -Name 'Docker Desktop' -ErrorAction SilentlyContinue)) {
      throw "Docker Desktop no pudo iniciar (código $($proceso.ExitCode)). Revisa Docker Desktop desde tu sesión de Windows. $resultado"
    }
  } while ([DateTime]::UtcNow -lt $limite)
  throw "Docker no respondió en 120 segundos. Comprueba el motor Linux y docker context ls. $resultado"
}
if ($Modo -eq 'ejecutar') { EsperarDockerLinux }
$fallos = @()
foreach ($nombre in 'api','web','e2e') {
  if ($Grupo -ne 'todo' -and $Grupo -ne $nombre -and !($Grupo -eq 'rapido' -and $nombre -ne 'e2e')) { continue }
  $repo = if ($nombre -eq 'api') { (Resolve-Path $Api).Path } else { $web }
  $archivo = if ($nombre -eq 'e2e') { 'e2e.yml' } else { 'ci.yml' }
  $flujo = Join-Path $repo ".github/workflows/$archivo"
  $opciones = @('workflow_dispatch','--rm','-P',"ubuntu-latest=$Imagen",'--secret-file','.act-empty-secrets','--env-file','.act-empty-env')
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("fin-act-"+[guid]::NewGuid())
  [void](New-Item -ItemType Directory -Path $tmp)
  Push-Location $repo
  try {
    if ($Modo -eq 'listar') { $opciones += '-l' }
    else {
      if ($Modo -eq 'validar') { $opciones += @('--validate','--strict') }
      # El runner de act usa la red host y PostgreSQL publica el puerto 5432 en localhost.
      $yaml = [IO.File]::ReadAllText($flujo).Replace('--health-cmd "pg_isready', '--tmpfs /var/lib/postgresql --health-cmd "pg_isready')
      if ($nombre -eq 'e2e') {
        # Empaqueta el estado local versionado, sin .git, secretos ni dependencias.
        $tar = Join-Path $tmp 'api.tar'
        git -c safe.directory=* -C $Api archive --format=tar --output=$tar HEAD
        if ($LASTEXITCODE) { throw 'No se pudo empaquetar la API.' }
        $opciones += @('--container-options', "--mount type=bind,source=`"$tar`",target=/tmp/api.tar,readonly")
        $patron = '(?ms)^      - name: Descargar API para E2E.*?(?=^      - name:)'
        if ($yaml -notmatch $patron) { throw 'Revisar el paso de checkout de la API.' }
        $yaml = $yaml -replace $patron,"      - name: API local`n        run: mkdir api && tar -xf /tmp/api.tar -C api`n"
      }
      if ($nombre -ne 'api') {
        $yaml = $yaml.Replace('      - name: Configurar pnpm', "      - name: Preparar Chrome`n        run: command -v google-chrome || (curl --retry 4 --retry-all-errors --speed-limit 1024 --speed-time 30 -C - -fsSL https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o /tmp/chrome.deb && apt-get update && apt-get install -y /tmp/chrome.deb)`n      - name: Configurar pnpm")
      }
      $flujo = Join-Path $tmp $archivo
      [IO.File]::WriteAllText($flujo,$yaml,[Text.UTF8Encoding]::new($false))
    }
    if ($Grupo -eq 'rapido' -and $nombre -eq 'api') { $opciones += @('-j','build-and-test') }
    Write-Host "[$Modo] $nombre"
    & $act @opciones -W $flujo
    if ($LASTEXITCODE) { $fallos += $nombre }
  } finally {
    Pop-Location
    foreach ($f in 'api.tar','ci.yml','e2e.yml') {
      $ruta = Join-Path $tmp $f
      if (Test-Path -LiteralPath $ruta) { Remove-Item -LiteralPath $ruta }
    }
    [IO.Directory]::Delete($tmp)
  }
}
if ($fallos.Count) { throw "Fallaron los grupos $($fallos -join ', ')" }
