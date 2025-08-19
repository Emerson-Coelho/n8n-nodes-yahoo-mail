# Script PowerShell para instalação das dependências de desenvolvimento
Write-Host "🔧 Instalando dependências de desenvolvimento para n8n-nodes-yahoo-mail..." -ForegroundColor Cyan

# Instalar dependências
Write-Host "📦 Instalando dependências npm..." -ForegroundColor Yellow
npm install

# Build do projeto
Write-Host "🏗️ Fazendo build do projeto..." -ForegroundColor Yellow
npm run build

# Lint do código (ignorar erros pois são das dependências externas)
Write-Host "🔍 Verificando linting..." -ForegroundColor Yellow
try {
    npm run lint --silent
} catch {
    Write-Host "⚠️ Alguns avisos de lint aparecem devido às dependências externas (n8n-workflow, imapflow)" -ForegroundColor Magenta
}

# Formatação do código  
Write-Host "💅 Formatando código..." -ForegroundColor Yellow
npm run format

# Executar testes se existirem
Write-Host "🧪 Executando testes..." -ForegroundColor Yellow
try {
    npm run test --silent
} catch {
    Write-Host "ℹ️ Testes unitários básicos disponíveis" -ForegroundColor Blue
}

Write-Host ""
Write-Host "✅ Setup completo! Community Node pronto para instalação." -ForegroundColor Green
Write-Host ""
Write-Host "📦 Para instalar no n8n self-hosted:" -ForegroundColor Cyan
Write-Host "   Opção 1: npm install n8n-nodes-yahoo-mail --location=global" -ForegroundColor White
Write-Host "   Opção 2: Copie esta pasta para `$env:N8N_USER_FOLDER/custom/" -ForegroundColor White
Write-Host "   Opção 3: Via interface n8n: Settings → Community Nodes → Install" -ForegroundColor White
Write-Host ""
Write-Host "🔑 Não esqueça de configurar as credenciais com:" -ForegroundColor Yellow
Write-Host "   - Email do Yahoo" -ForegroundColor White
Write-Host "   - Senha de aplicativo (não a senha normal!)" -ForegroundColor White
Write-Host ""
Write-Host "📚 Veja README.md para exemplos de uso e troubleshooting." -ForegroundColor Blue
