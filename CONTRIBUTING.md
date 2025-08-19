# Contribuindo para n8n-nodes-yahoo-mail

Obrigado pelo interesse em contribuir! Este projeto é um Community Node para n8n que permite integração com Yahoo Mail.

## 🚀 Como Contribuir

### Reportar Bugs

1. Verifique se o bug já não foi reportado nas [Issues](https://github.com/seu-usuario/n8n-nodes-yahoo-mail/issues)
2. Se não existir, crie uma nova issue com:
   - Título descritivo
   - Descrição detalhada do problema
   - Passos para reproduzir
   - Versões (n8n, Node.js, SO)
   - Logs de erro (remova informações sensíveis)

### Sugerir Funcionalidades

1. Abra uma issue com o template de feature request
2. Descreva claramente:
   - O problema que a funcionalidade resolve
   - A solução proposta
   - Alternativas consideradas
   - Impacto estimado

### Desenvolvimento

#### Configuração do Ambiente

```bash
# Clone o repositório
git clone https://github.com/seu-usuario/n8n-nodes-yahoo-mail.git
cd n8n-nodes-yahoo-mail

# Instale dependências
npm install

# Execute setup de desenvolvimento
chmod +x scripts/install-dev.sh
./scripts/install-dev.sh

# Ou no Windows
.\scripts\install-dev.ps1
```

#### Estrutura do Projeto

```
n8n-nodes-yahoo-mail/
├── credentials/           # Definição de credenciais
├── nodes/                # Nodes do n8n (Trigger e Action)
├── utils/                # Utilitários (IMAP, SMTP, normalização)
├── examples/             # Exemplos de workflows
├── tests/                # Testes unitários
├── scripts/              # Scripts de automação
└── dist/                 # Build output (gerado)
```

#### Padrões de Código

- **TypeScript**: Todo código deve ser tipado
- **ESLint**: Execute `npm run lint` antes de commitar
- **Prettier**: Execute `npm run format` para formatação
- **Commits**: Use [Conventional Commits](https://conventionalcommits.org/)

#### Exemplo de Commit
```
feat: adicionar suporte para filtros personalizados de busca

- Implementa filtros por remetente específico
- Adiciona suporte para busca por palavras-chave no corpo
- Atualiza documentação com novos exemplos

Closes #15
```

#### Testing

```bash
# Executar testes
npm test

# Executar testes em modo watch
npm run test:watch

# Build e verificação completa
npm run build
npm run lint
```

#### Pull Requests

1. **Fork** o repositório
2. **Crie uma branch** para sua feature: `git checkout -b feature/nova-funcionalidade`
3. **Faça commits** pequenos e descritivos
4. **Adicione testes** se aplicável
5. **Atualize documentação** se necessário
6. **Execute testes**: `npm test`
7. **Execute build**: `npm run build`
8. **Abra o PR** com descrição clara

##### Template de PR

```markdown
## Descrição
Breve descrição das mudanças realizadas.

## Tipo de Mudança
- [ ] Bug fix
- [ ] Nova funcionalidade
- [ ] Breaking change
- [ ] Documentação

## Checklist
- [ ] Código segue padrões do projeto
- [ ] Testes adicionados/atualizados
- [ ] Documentação atualizada
- [ ] Build passa sem erros
- [ ] Linting passa sem erros

## Como Testar
1. Passos para testar as mudanças...
```

## 🏗 Arquitetura

### Nodes n8n

#### YahooMailTrigger
- **Tipo**: Trigger Node
- **Funcionalidade**: Monitora emails em tempo real via IMAP IDLE
- **Arquivo**: `nodes/YahooMailTrigger.node.ts`

#### YahooMail  
- **Tipo**: Action Node
- **Funcionalidade**: Operações CRUD em emails e pastas
- **Arquivo**: `nodes/YahooMail.node.ts`

### Utilitários

#### IMAP (`utils/imap.ts`)
- Gerenciamento de conexões IMAP
- Busca e fetch de mensagens
- Manipulação de flags e pastas
- Download de anexos

#### SMTP (`utils/smtp.ts`)
- Envio de emails via SMTP
- Suporte a anexos
- Reply e forward com threading

#### Normalização (`utils/normalize.ts`)
- Padronização de estruturas de dados
- Conversão entre formatos n8n e IMAP
- Sanitização de dados

## 🧪 Testando

### Testes Unitários
```bash
npm test
```

### Teste Manual
1. **Build do projeto**: `npm run build`
2. **Instale localmente**: `npm link`
3. **Configure n8n**: Adicione node ao path
4. **Teste workflows**: Use exemplos da pasta `examples/`

### Teste com Yahoo Mail
1. **Crie conta de teste** no Yahoo
2. **Configure 2FA**
3. **Gere App Password**
4. **Configure credenciais** no n8n
5. **Teste operações básicas**

## 📋 Guidelines

### Code Style
- Use **ES modules** (import/export)
- **Arrow functions** quando apropriado
- **Async/await** em vez de Promises
- **Destructuring** para limpeza de código
- **Optional chaining** (`?.`) para segurança

### Tratamento de Erros
- Use try/catch em operações assíncronas
- Implemente fallbacks quando possível
- Log errors apropriadamente
- Forneça mensagens de erro claras ao usuário

### Documentação
- **JSDoc** para funções públicas
- **README** atualizado com novas features
- **Exemplos práticos** em workflows
- **Troubleshooting** para issues comuns

## 🔒 Segurança

- **Nunca** commite credenciais
- **Sanitize** logs de informações sensíveis
- **Valide** inputs do usuário
- **Use** conexões TLS sempre que possível

## 📞 Suporte

- **Issues**: Para bugs e feature requests
- **Discussions**: Para perguntas gerais
- **Email**: Para questões de segurança

---

**Obrigado por contribuir! 🙏**

Sua ajuda torna este projeto melhor para toda a comunidade n8n.
