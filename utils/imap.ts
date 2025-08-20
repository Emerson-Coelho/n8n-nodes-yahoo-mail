import { ImapFlow } from 'imapflow';
import type { 
	FetchQueryObject, 
	MessageStructureObject
} from 'imapflow';
import type { ICredentialDataDecryptedObject } from 'n8n-workflow';
import { normalizeMessage, type NormalizedMessage } from './normalize';

export interface ImapConfig {
	host: string;
	port: number;
	secure: boolean;
	auth: {
		user: string;
		pass: string;
	};
	logger?: false;
	// Forwarded to Node TLS. Using a broad type to avoid leaking tls types here
	tls?: any;
	// Timeouts to avoid hanging executions in unstable networks
	socketTimeout?: number;
	commandTimeout?: number;
}

export interface SearchOptions {
	search?: string;
	since?: Date;
	before?: Date;
	unread?: boolean;
	flagged?: boolean;
	hasAttachment?: boolean;
	limit?: number;
	offset?: number;
}

export interface AttachmentInfo {
	partId: string;
	fileName?: string;
	mimeType: string;
	size: number;
	disposition?: string;
	contentId?: string;
}

export const createImapConfig = (credentials: ICredentialDataDecryptedObject): ImapConfig => ({
	host: credentials.imapHost as string,
	port: credentials.imapPort as number,
	secure: !credentials.useStartTLS as boolean,
	auth: {
		user: credentials.email as string,
		pass: credentials.appPassword as string,
	},
	logger: false,
	// TLS tweaks for better compatibility with Yahoo endpoints and OpenSSL 3
	tls: {
		minVersion: 'TLSv1.2',
		// Prefer widely-supported curves first to avoid "wrong curve preferences"
		ecdhCurve: 'prime256v1:secp384r1',
		// Limit to modern secure cipher suites
		ciphers: 'TLS_AES_256_GCM_SHA384:TLS_AES_128_GCM_SHA256:TLS_CHACHA20_POLY1305_SHA256:HIGH:!aNULL:!eNULL',
		// Ensure SNI is always sent
		servername: credentials.imapHost as string,
	},
	// Reasonable defaults to prevent hanging operations
	socketTimeout: 60_000,
	commandTimeout: 60_000,
});

export const connectImap = async (config: ImapConfig): Promise<ImapFlow> => {
	const client = new ImapFlow(config);
	await client.connect();
	return client;
};

export const buildSearchQuery = (options: SearchOptions = {}): { [key: string]: any } => {
	const query: { [key: string]: any } = {};
	
	if (options.unread) {
		query.unseen = true;
	}
	
	if (options.flagged) {
		query.flagged = true;
	}
	
	if (options.since) {
		query.since = options.since;
	}
	
	if (options.before) {
		query.before = options.before;
	}
	
	if (options.search) {
		// Busca no assunto e corpo
		query.or = [
			{ subject: options.search },
			{ body: options.search }
		];
	}
	
	return Object.keys(query).length > 0 ? query : { all: true };
};

export const fetchMessages = async (
	client: ImapFlow,
	mailbox: string,
	options: SearchOptions = {},
	includeBody = false,
): Promise<NormalizedMessage[]> => {
	await client.mailboxOpen(normalizeMailboxName(mailbox));
	
	const searchQuery = buildSearchQuery(options);
	const searchResult = await client.search(searchQuery);
	
	if (!searchResult || searchResult.length === 0) {
		return [];
	}
	
	// Aplicar offset e limit
	let uids = Array.from(searchResult as number[]);
	if (options.offset) {
		uids = uids.slice(options.offset);
	}
	if (options.limit) {
		uids = uids.slice(0, options.limit);
	}
	
	const fetchQuery: FetchQueryObject = {
		uid: true,
		envelope: true,
		bodyStructure: true,
		size: true,
		flags: true,
		internalDate: true,
		headers: true,
	};
	
	if (includeBody) {
		fetchQuery.bodyParts = ['TEXT', '1'];
	}
	
	const messages: NormalizedMessage[] = [];
	
	// Convert array to sequence string
	const sequenceString = uids.join(',');
	for await (const msg of client.fetch(sequenceString, fetchQuery)) {
		let text: string | undefined;
		let html: string | undefined;
		
		if (includeBody && msg.bodyParts) {
			// Extrair texto e HTML das partes do corpo
			const textPart = msg.bodyParts.get('1.1') || msg.bodyParts.get('1');
			const htmlPart = msg.bodyParts.get('1.2');
			
			if (textPart) {
				text = textPart.toString();
			}
			
			if (htmlPart) {
				html = htmlPart.toString();
			}
		}
		
		// Extrair anexos se existirem
		const attachments = msg.bodyStructure ? getAttachments(msg.bodyStructure) : undefined;
		
		const normalized = normalizeMessage(msg, mailbox, text, html, attachments);
		messages.push(normalized);
	}
	
	return messages;
};

export const fetchMessageByUid = async (
	client: ImapFlow,
	mailbox: string,
	uid: number,
	includeBody = true,
): Promise<NormalizedMessage | null> => {
	await client.mailboxOpen(normalizeMailboxName(mailbox));
	
	const fetchQuery: FetchQueryObject = {
		uid: true,
		envelope: true,
		bodyStructure: true,
		size: true,
		flags: true,
		internalDate: true,
		headers: true,
	};
	
	if (includeBody) {
		fetchQuery.bodyParts = ['TEXT', 'HEADER'];
	}
	
	const messages = client.fetch(String(uid), fetchQuery, { uid: true });
	
	for await (const msg of messages) {
		let text: string | undefined;
		let html: string | undefined;
		
		if (includeBody && msg.bodyParts) {
			const bodyParts = extractTextAndHtml(msg.bodyStructure, msg.bodyParts);
			text = bodyParts.text;
			html = bodyParts.html;
		}
		
		// Extrair anexos se existirem
		const attachments = msg.bodyStructure ? getAttachments(msg.bodyStructure) : undefined;
		
		return normalizeMessage(msg, mailbox, text, html, attachments);
	}
	
	return null;
};

export const extractTextAndHtml = (
	bodyStructure?: MessageStructureObject,
	bodyParts?: Map<string, Buffer>,
): { text?: string; html?: string } => {
	if (!bodyStructure || !bodyParts) {
		return {};
	}
	
	let text: string | undefined;
	let html: string | undefined;
	
	const processNode = (node: MessageStructureObject, partId = '1'): void => {
		if (node.type === 'text') {
			const content = bodyParts.get(partId);
			if (content) {
				const decoded = content.toString();
				const subtype = (node as any).subtype || '';
				if (subtype === 'plain') {
					text = decoded;
				} else if (subtype === 'html') {
					html = decoded;
				}
			}
		}
		
		if (node.childNodes) {
			node.childNodes.forEach((child, index) => {
				processNode(child, `${partId}.${index + 1}`);
			});
		}
	};
	
	// Processar estrutura do corpo
	processNode(bodyStructure);
	
	// Fallback: tentar extrair de partes comuns se não encontrou
	if (!text && !html) {
		// Tentar partes comuns
		const commonParts = ['1', '1.1', '1.2', 'TEXT', 'HEADER'];
		for (const partId of commonParts) {
			const content = bodyParts.get(partId);
			if (content) {
				const decoded = content.toString();
				// Detectar se é HTML ou texto
				if (decoded.includes('<html>') || decoded.includes('<body>') || decoded.includes('<div>')) {
					if (!html) html = decoded;
				} else {
					if (!text) text = decoded;
				}
			}
		}
	}
	
	return { text, html };
};

export const getAttachments = (bodyStructure?: MessageStructureObject): AttachmentInfo[] => {
	if (!bodyStructure) return [];
	
	const attachments: AttachmentInfo[] = [];
	
	const processNode = (node: MessageStructureObject, partId = '1'): void => {
		const isAttachment = 
			node.disposition === 'attachment' ||
			(node.type === 'application') ||
			(node.type === 'image' && node.disposition !== 'inline');
		
		if (isAttachment) {
			const subtype = (node as any).subtype || 'octet-stream';
			attachments.push({
				partId,
				fileName: node.dispositionParameters?.filename || node.parameters?.name || 'unnamed',
				mimeType: `${node.type}/${subtype}`,
				size: node.size || 0,
				disposition: node.disposition,
				contentId: node.id,
			});
		}
		
		if (node.childNodes) {
			node.childNodes.forEach((child, index) => {
				processNode(child, `${partId}.${index + 1}`);
			});
		}
	};
	
	processNode(bodyStructure);
	
	return attachments;
};

export const downloadAttachment = async (
	client: ImapFlow,
	mailbox: string,
	uid: number,
	partId: string,
): Promise<Buffer> => {
	await client.mailboxOpen(normalizeMailboxName(mailbox));
	
	const { content } = await client.download(String(uid), partId, {
		uid: true,
		chunkSize: 1024 * 1024, // 1MB chunks
	});
	
	// Convert Readable stream to Buffer
	if (Buffer.isBuffer(content)) {
		return content;
	}
	
	// If it's a Readable stream, convert to Buffer
	const chunks: Buffer[] = [];
	const stream = content as any;
	
	return new Promise((resolve, reject) => {
		stream.on('data', (chunk: Buffer) => chunks.push(chunk));
		stream.on('end', () => resolve(Buffer.concat(chunks)));
		stream.on('error', reject);
	});
};

export const markMessage = async (
	client: ImapFlow,
	mailbox: string,
	uid: number,
	flags: { seen?: boolean; flagged?: boolean; answered?: boolean },
): Promise<void> => {
	await client.mailboxOpen(normalizeMailboxName(mailbox));
	
	const flagsToAdd: string[] = [];
	const flagsToRemove: string[] = [];
	
	if (flags.seen !== undefined) {
		(flags.seen ? flagsToAdd : flagsToRemove).push('\\Seen');
	}
	
	if (flags.flagged !== undefined) {
		(flags.flagged ? flagsToAdd : flagsToRemove).push('\\Flagged');
	}
	
	if (flags.answered !== undefined) {
		(flags.answered ? flagsToAdd : flagsToRemove).push('\\Answered');
	}
	
	if (flagsToAdd.length > 0) {
		await client.messageFlagsAdd(String(uid), flagsToAdd, { uid: true });
	}
	
	if (flagsToRemove.length > 0) {
		await client.messageFlagsRemove(String(uid), flagsToRemove, { uid: true });
	}
};

export const moveMessage = async (
	client: ImapFlow,
	fromMailbox: string,
	uid: number,
	toMailbox: string,
): Promise<void> => {
	await client.mailboxOpen(normalizeMailboxName(fromMailbox));
	await client.messageMove(String(uid), normalizeMailboxName(toMailbox), { uid: true });
};

export const deleteMessage = async (
	client: ImapFlow,
	mailbox: string,
	uid: number,
	hardDelete = false,
): Promise<void> => {
	if (hardDelete) {
		await client.mailboxOpen(normalizeMailboxName(mailbox));
		await client.messageFlagsAdd(String(uid), ['\\Deleted'], { uid: true });
		// Note: Expunge is automatically handled by some IMAP servers or can be done separately
	} else {
		// Soft delete - move to Trash
		await moveMessage(client, mailbox, uid, 'Trash');
	}
};

// Mapeamento entre nomes da interface e nomes IMAP reais
const MAILBOX_MAPPING = new Map([
	['Inbox', 'INBOX'],
	['Sent', 'SENT'],
	['Drafts', 'DRAFTS'], 
	['Trash', 'TRASH'],
	// Manter outros nomes como estão
]);

const REVERSE_MAILBOX_MAPPING = new Map([
	['INBOX', 'Inbox'],
	['SENT', 'Sent'],
	['DRAFTS', 'Drafts'],
	['TRASH', 'Trash'],
]);

export const normalizeMailboxName = (uiName: string): string => {
	// Converter nome da interface para nome IMAP real
	return MAILBOX_MAPPING.get(uiName) || uiName;
};

export const denormalizeMailboxName = (imapName: string): string => {
	// Converter nome IMAP para nome da interface
	return REVERSE_MAILBOX_MAPPING.get(imapName) || imapName;
};

export const listMailboxes = async (client: ImapFlow): Promise<string[]> => {
	const mailboxes = await client.list();
	
	return mailboxes.map(box => {
		// Converter nomes IMAP para nomes amigáveis da interface
		return denormalizeMailboxName(box.path);
	});
};

export const createMailbox = async (client: ImapFlow, name: string): Promise<void> => {
	await client.mailboxCreate(name);
};

export const deleteMailbox = async (client: ImapFlow, name: string): Promise<void> => {
	await client.mailboxDelete(name);
};

export const emptyTrash = async (client: ImapFlow): Promise<void> => {
	const trashBoxes = ['Trash', 'Deleted Messages', 'INBOX.Trash'];
	
	for (const trashBox of trashBoxes) {
		try {
			await client.mailboxOpen(normalizeMailboxName(trashBox));
			// Marcar todas as mensagens como deletadas
			const allMessages = await client.search({ all: true });
			if (allMessages && Array.isArray(allMessages) && allMessages.length > 0) {
				const sequenceString = allMessages.join(',');
				await client.messageFlagsAdd(sequenceString, ['\\Deleted']);
				// Note: Expunge is automatically handled by some IMAP servers
			}
			break; // Se encontrou e processou uma lixeira, para
		} catch (error) {
			// Continua tentando outras possíveis lixeiras
			continue;
		}
	}
};
