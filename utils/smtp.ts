import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import type { ICredentialDataDecryptedObject } from 'n8n-workflow';
import type { NormalizedAddress } from './normalize';

export interface SmtpConfig {
	host: string;
	port: number;
	secure: boolean;
	auth: {
		user: string;
		pass: string;
	};
	tls?: {
		rejectUnauthorized: boolean;
	};
}

export interface EmailAttachment {
	filename?: string;
	content?: Buffer | string;
	path?: string;
	contentType?: string;
	contentDisposition?: 'attachment' | 'inline';
	cid?: string;
}

export interface EmailOptions {
	from?: string;
	to: string | string[];
	cc?: string | string[];
	bcc?: string | string[];
	subject: string;
	text?: string;
	html?: string;
	attachments?: EmailAttachment[];
	replyTo?: string;
	inReplyTo?: string;
	references?: string;
	messageId?: string;
}

export interface ReplyOptions {
	replyAll?: boolean;
	text?: string;
	html?: string;
	attachments?: EmailAttachment[];
	noteText?: string;
	noteHtml?: string;
}

export interface ForwardOptions {
	to: string | string[];
	cc?: string | string[];
	bcc?: string | string[];
	noteText?: string;
	noteHtml?: string;
	attachments?: EmailAttachment[];
}

export const createSmtpConfig = (credentials: ICredentialDataDecryptedObject): SmtpConfig => {
	const port = credentials.smtpPort as number;
	const useStartTLS = credentials.useStartTLS as boolean;
	
	return {
		host: credentials.smtpHost as string,
		port,
		secure: !useStartTLS && port === 465, // SSL para porta 465, STARTTLS para 587
		auth: {
			user: credentials.email as string,
			pass: credentials.appPassword as string,
		},
		tls: {
			rejectUnauthorized: false,
		},
	};
};

export const createTransporter = (config: SmtpConfig): Transporter => {
	return nodemailer.createTransport({
		host: config.host,
		port: config.port,
		secure: config.secure,
		auth: config.auth,
		tls: config.tls,
	} as any);
};

export const sendEmail = async (
	transporter: Transporter,
	options: EmailOptions,
): Promise<{ messageId: string; response: string }> => {
	const result = await transporter.sendMail({
		from: options.from,
		to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
		cc: options.cc ? (Array.isArray(options.cc) ? options.cc.join(', ') : options.cc) : undefined,
		bcc: options.bcc ? (Array.isArray(options.bcc) ? options.bcc.join(', ') : options.bcc) : undefined,
		subject: options.subject,
		text: options.text,
		html: options.html,
		attachments: options.attachments as any,
		replyTo: options.replyTo,
		inReplyTo: options.inReplyTo,
		references: options.references,
		messageId: options.messageId,
	});
	
	return {
		messageId: (result as any).messageId || 'unknown',
		response: (result as any).response || 'sent',
	};
};

export const prepareReplyEmail = (
	originalMessage: {
		messageId?: string;
		subject?: string;
		from: NormalizedAddress[];
		to: NormalizedAddress[];
		cc: NormalizedAddress[];
		references?: string;
	},
	replyOptions: ReplyOptions,
	fromEmail: string,
): EmailOptions => {
	const { replyAll = false, text, html, attachments, noteText, noteHtml } = replyOptions;
	
	// Determinar destinatários
	const replyTo = originalMessage.from.map(addr => addr.address);
	const to = replyTo;
	let cc: string[] = [];
	
	if (replyAll) {
		// Incluir todos os destinatários originais, exceto o remetente atual
		const allRecipients = [
			...originalMessage.to,
			...originalMessage.cc,
		].filter(addr => addr.address !== fromEmail);
		
		cc = [...new Set(allRecipients.map(addr => addr.address))];
	}
	
	// Preparar subject
	const subject = originalMessage.subject?.startsWith('Re:') 
		? originalMessage.subject 
		: `Re: ${originalMessage.subject || ''}`;
	
	// Preparar corpo da mensagem
	const finalText = noteText || text;
	const finalHtml = noteHtml || html;
	
	// Headers para threading
	const references = originalMessage.references 
		? `${originalMessage.references} ${originalMessage.messageId}`
		: originalMessage.messageId;
	
	return {
		to,
		cc: cc.length > 0 ? cc : undefined,
		subject,
		text: finalText,
		html: finalHtml,
		attachments,
		inReplyTo: originalMessage.messageId,
		references,
	};
};

export const prepareForwardEmail = (
	originalMessage: {
		subject?: string;
		from: NormalizedAddress[];
		to: NormalizedAddress[];
		date?: Date;
		text?: string;
		html?: string;
	},
	forwardOptions: ForwardOptions,
): EmailOptions => {
	const { to, cc, bcc, noteText, noteHtml, attachments } = forwardOptions;
	
	// Subject
	const subject = originalMessage.subject?.startsWith('Fwd:') || originalMessage.subject?.startsWith('Fw:')
		? originalMessage.subject 
		: `Fwd: ${originalMessage.subject || ''}`;
	
	// Preparar informações do email original
	const fromStr = originalMessage.from.map(addr => 
		addr.name ? `${addr.name} <${addr.address}>` : addr.address
	).join(', ');
	
	const toStr = originalMessage.to.map(addr => 
		addr.name ? `${addr.name} <${addr.address}>` : addr.address
	).join(', ');
	
	const dateStr = originalMessage.date?.toLocaleString() || '';
	
	// Corpo da mensagem
	const forwardHeader = '\n\n---------- Forwarded message ----------\n' +
		`From: ${fromStr}\n` +
		`Date: ${dateStr}\n` +
		`Subject: ${originalMessage.subject || ''}\n` +
		`To: ${toStr}\n\n`;
	
	const finalText = (noteText || '') + forwardHeader + (originalMessage.text || '');
	
	let finalHtml = '';
	if (noteHtml || originalMessage.html) {
		const htmlHeader = '<br><br><div style="border-left: 1px solid #ccc; padding-left: 10px;">' +
			'<strong>---------- Forwarded message ----------</strong><br>' +
			`<strong>From:</strong> ${fromStr}<br>` +
			`<strong>Date:</strong> ${dateStr}<br>` +
			`<strong>Subject:</strong> ${originalMessage.subject || ''}<br>` +
			`<strong>To:</strong> ${toStr}<br><br>` +
			(originalMessage.html || '') +
			'</div>';
		
		finalHtml = (noteHtml || '') + htmlHeader;
	}
	
	return {
		to: Array.isArray(to) ? to : [to],
		cc,
		bcc,
		subject,
		text: finalText,
		html: finalHtml || undefined,
		attachments,
	};
};

export const validateEmailAddress = (email: string): boolean => {
	const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	return emailRegex.test(email);
};

export const parseEmailAddresses = (addresses: string | string[]): string[] => {
	if (Array.isArray(addresses)) {
		return addresses.flatMap(addr => parseEmailAddresses(addr));
	}
	
	// Split por vírgulas e limpar espaços
	return addresses
		.split(',')
		.map(addr => addr.trim())
		.filter(addr => addr && validateEmailAddress(addr));
};

export const verifyConnection = async (transporter: Transporter): Promise<boolean> => {
	try {
		const result = await transporter.verify();
		return result;
	} catch (error) {
		return false;
	}
};
