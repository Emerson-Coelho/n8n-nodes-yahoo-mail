# Script para testar instalação do Community Node
Write-Host "🧪 Testando instalação do n8n-nodes-yahoo-mail..." -ForegroundColor Cyan

# Verificar se o n8n está instalado
Write-Host "📋 Verificando pré-requisitos..." -ForegroundColor Yellow
try {
    $n8nVersion = n8n --version 2>$null
    if ($n8nVersion) {
        Write-Host "✅ n8n encontrado: $n8nVersion" -ForegroundColor Green
    } else {
        Write-Host "❌ n8n não está instalado ou não está no PATH" -ForegroundColor Red
        Write-Host "   Instale com: npm install n8n -g" -ForegroundColor White
        exit 1
    }
} catch {
    Write-Host "❌ Erro ao verificar n8n" -ForegroundColor Red
    exit 1
}

# Verificar se o build existe
if (!(Test-Path "dist/index.js")) {
    Write-Host "❌ Build não encontrado. Execute: npm run build" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Build encontrado" -ForegroundColor Green

# Criar pacote para instalação
Write-Host "📦 Criando pacote para instalação..." -ForegroundColor Yellow
npm pack

# Encontrar o arquivo .tgz criado
$packageFile = Get-ChildItem "n8n-nodes-yahoo-mail-*.tgz" | Select-Object -First 1

if ($packageFile) {
    Write-Host "✅ Pacote criado: $($packageFile.Name)" -ForegroundColor Green
    
    # Instruções de instalação
    Write-Host ""
    Write-Host "🚀 INSTRUÇÕES DE INSTALAÇÃO:" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Método 1 - Instalação Global:" -ForegroundColor Yellow
    Write-Host "   npm install $($packageFile.Name) --location=global" -ForegroundColor White
    Write-Host ""
    Write-Host "Método 2 - Pasta Custom:" -ForegroundColor Yellow
    Write-Host "   1. Copie esta pasta para: `$env:N8N_USER_FOLDER\custom\" -ForegroundColor White
    Write-Host "   2. Reinicie o n8n" -ForegroundColor White
    Write-Host ""
    Write-Host "Método 3 - Descompactar pacote:" -ForegroundColor Yellow
    Write-Host "   1. tar -xzf $($packageFile.Name)" -ForegroundColor White  
    Write-Host "   2. Copie pasta 'package' para `$env:N8N_USER_FOLDER\custom\" -ForegroundColor White
    Write-Host ""
    Write-Host "📍 Localização típica do N8N_USER_FOLDER:" -ForegroundColor Cyan
    Write-Host "   Windows: C:\Users\<usuario>\.n8n\" -ForegroundColor White
    Write-Host "   Linux/Mac: ~/.n8n/" -ForegroundColor White
    Write-Host ""
    Write-Host "⚠️ IMPORTANTE:" -ForegroundColor Red
    Write-Host "   1. Configure as credenciais Yahoo App Password" -ForegroundColor White
    Write-Host "   2. Reinicie o n8n após a instalação" -ForegroundColor White
    Write-Host "   3. Procure por 'Yahoo Mail' nos nodes" -ForegroundColor White
    
} else {
    Write-Host "❌ Falha ao criar pacote" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "✅ Teste de instalação concluído!" -ForegroundColor Green
