# 🚀 Quick Start - n8n Yahoo Mail Node

## ⚡ Instalação Rápida

### 1. Instalar o Node
```bash
# Instale globalmente
npm install n8n-nodes-yahoo-mail --location=global

# Reinicie o n8n
```

### 2. Configurar Credenciais Yahoo

1. **Habilite 2FA** na sua conta Yahoo
2. **Gere App Password**:
   - Vá em [Account Security](https://account.yahoo.com/account/security)
   - Clique em "Gerar senhas de app" 
   - Selecione "Outro (personalizado)"
   - Digite "n8n-automation"
   - **Copie a senha gerada** (16 caracteres)

### 3. Configurar no n8n

1. **Credentials** → **Add new**
2. Procure **"Yahoo App Password (IMAP/SMTP)"**
3. Preencha:
   - **Email**: `seu_email@yahoo.com`
   - **App Password**: `cole a senha de 16 caracteres`
   - Deixe outros campos como padrão
4. **Test** → **Save**

## 📧 Primeiro Workflow

### Monitor de Emails Simples

```json
{
  "nodes": [
    {
      "name": "Yahoo Mail Trigger",
      "type": "n8n-nodes-yahoo-mail.yahooMailTrigger",
      "parameters": {
        "mailbox": "INBOX",
        "filters": { "unread": true },
        "behavior": { "markAsSeen": false }
      }
    },
    {
      "name": "Log New Email",
      "type": "n8n-nodes-base.set",
      "parameters": {
        "values": {
          "string": [
            {
              "name": "from",
              "value": "={{$json.from[0].address}}"
            },
            {
              "name": "subject", 
              "value": "={{$json.subject}}"
            }
          ]
        }
      }
    }
  ]
}
```

### Usar no n8n:
1. **New Workflow**
2. **Import from JSON**
3. Cole o JSON acima
4. Configure suas credenciais
5. **Save** e **Activate**

## 🔧 Operações Principais

### Trigger Node
- ✅ **Monitorar** novos emails em tempo real
- ✅ **Filtrar** por lido, data, busca, anexos
- ✅ **Auto-marcar** como lido

### Action Node  
- ✅ **Listar** mensagens com filtros
- ✅ **Obter** email completo 
- ✅ **Baixar** anexos como binário
- ✅ **Marcar** flags (lida, sinalizada)
- ✅ **Mover** entre pastas
- ✅ **Excluir** (soft/hard)
- ✅ **Enviar** novos emails
- ✅ **Responder** com threading
- ✅ **Encaminhar** mensagens
- ✅ **Gerenciar** pastas (criar/excluir)

## ⚠️ Troubleshooting

### "Autenticação falhou"
- ✅ Confirme que está usando **App Password** (não senha normal)
- ✅ Verifique se **2FA está habilitado**
- ✅ Tente gerar uma nova App Password

### "Conexão recusada"
- ✅ Verifique firewall (portas 993, 465, 587)
- ✅ Confirme conexão com internet
- ✅ Teste credenciais no botão "Test"

### "Trigger não recebe emails"  
- ✅ Teste com `unread: false` primeiro
- ✅ Envie um email de teste para si mesmo
- ✅ Verifique logs do n8n

## 📚 Recursos

- **[README Completo](README.md)** - Documentação detalhada
- **[Exemplos](examples/)** - Workflows prontos
- **[Issues](https://github.com/seu-usuario/n8n-nodes-yahoo-mail/issues)** - Suporte

---

**Pronto! Seu n8n agora pode gerenciar emails do Yahoo Mail! 🎉**
