import type {
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class YahooAppPasswordApi implements ICredentialType {
	name = 'yahooAppPasswordApi';
	displayName = 'Yahoo App Password (IMAP/SMTP)';
	documentationUrl = 'https://help.yahoo.com/kb/generate-manage-third-party-passwords-sln15241.html';
	properties: INodeProperties[] = [
		{
			displayName: 'Email',
			name: 'email',
			type: 'string',
			placeholder: 'seu_email@yahoo.com',
			default: '',
			required: true,
			description: 'Seu endereço de email do Yahoo',
		},
		{
			displayName: 'App Password',
			name: 'appPassword',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			required: true,
			description: 'Senha de aplicativo gerada no Yahoo (não é sua senha normal)',
			hint: 'Vá em Configurações da Conta > Segurança > Gerar senhas de app',
		},
		{
			displayName: 'IMAP Host',
			name: 'imapHost',
			type: 'string',
			default: 'imap.mail.yahoo.com',
			required: true,
			description: 'Servidor IMAP do Yahoo Mail',
		},
		{
			displayName: 'IMAP Port',
			name: 'imapPort',
			type: 'number',
			default: 993,
			required: true,
			description: 'Porta IMAP (993 para SSL/TLS)',
		},
		{
			displayName: 'SMTP Host',
			name: 'smtpHost',
			type: 'string',
			default: 'smtp.mail.yahoo.com',
			required: true,
			description: 'Servidor SMTP do Yahoo Mail',
		},
		{
			displayName: 'SMTP Port',
			name: 'smtpPort',
			type: 'number',
			default: 465,
			required: true,
			description: 'Porta SMTP (465 para SSL/TLS, 587 para STARTTLS)',
		},
		{
			displayName: 'Use STARTTLS',
			name: 'useStartTLS',
			type: 'boolean',
			default: false,
			description: 'Whether to use STARTTLS (necessário para porta 587)',
		},
	];




}
