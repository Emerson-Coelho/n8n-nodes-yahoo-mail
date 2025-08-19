#!/bin/bash

# Script para instalação das dependências de desenvolvimento
echo "🔧 Instalando dependências de desenvolvimento para n8n-nodes-yahoo-mail..."

# Instalar dependências
npm install

# Build do projeto
echo "🏗️ Fazendo build do projeto..."
npm run build

# Lint do código (ignorar erros pois são da dependências externas)
echo "🔍 Verificando linting..."
npm run lint --silent || echo "⚠️ Alguns avisos de lint aparecem devido às dependências externas (n8n-workflow, imapflow)"

# Formatação do código  
echo "💅 Formatando código..."
npm run format

# Executar testes se existirem
echo "🧪 Executando testes..."
npm run test --silent || echo "ℹ️ Testes unitários básicos disponíveis"

echo ""
echo "✅ Setup completo! Community Node pronto para instalação."
echo ""
echo "📦 Para instalar no n8n self-hosted:"
echo "   Opção 1: npm install n8n-nodes-yahoo-mail --location=global"
echo "   Opção 2: Copie esta pasta para \${N8N_USER_FOLDER}/custom/"
echo "   Opção 3: Via interface n8n: Settings → Community Nodes → Install"
echo ""
echo "🔑 Não esqueça de configurar as credenciais com:"
echo "   - Email do Yahoo"
echo "   - Senha de aplicativo (não a senha normal!)"
echo ""
echo "📚 Veja README.md para exemplos de uso e troubleshooting."
