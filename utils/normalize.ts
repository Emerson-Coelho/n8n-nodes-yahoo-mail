import type { FetchMessageObject } from 'imapflow';
import type { IDataObject } from 'n8n-workflow';

export interface AttachmentInfo {
	partId: string;
	fileName?: string;
	mimeType: string;
	size: number;
	disposition?: string;
	contentId?: string;
}

export interface NormalizedAddress {
	name?: string;
	address: string;
}

export interface NormalizedMessage extends IDataObject {
	id: string;
	uid: number;
	mailbox: string;
	subject?: string;
	from: NormalizedAddress[];
	to: NormalizedAddress[];
	cc: NormalizedAddress[];
	bcc: NormalizedAddress[];
	date?: Date;
	size: number;
	flags: string[];
	hasAttachments: boolean;
	attachments?: AttachmentInfo[];
	snippet?: string;
	headers: Record<string, string>;
	text?: string;
	html?: string;
}

export const normalizeAddress = (addr: any): NormalizedAddress => {
	if (typeof addr === 'string') {
		return { address: addr };
	}
	
	return {
		name: addr.name || undefined,
		address: addr.address || addr.email || String(addr),
	};
};

export const normalizeAddresses = (addresses?: any[]): NormalizedAddress[] => {
	if (!addresses || !Array.isArray(addresses)) return [];
	
	return addresses.map(normalizeAddress);
};

export const createSnippet = (text?: string, html?: string, maxLength = 150): string => {
	let content = text || '';
	
	// Se não tem texto mas tem HTML, extrair texto básico do HTML
	if (!content && html) {
		content = html
			.replace(/<[^>]*>/g, ' ') // Remove tags HTML
			.replace(/\s+/g, ' ') // Normaliza espaços
			.trim();
	}
	
	if (content.length <= maxLength) {
		return content;
	}
	
	return content.substring(0, maxLength).trim() + '...';
};

export const normalizeFlags = (flags: string[] | Set<string>): string[] => {
	const standardFlags = new Set([
		'\\Seen', '\\Answered', '\\Flagged', '\\Deleted', '\\Draft', '\\Recent'
	]);
	
	const flagsArray = Array.isArray(flags) ? flags : Array.from(flags);
	
	return flagsArray.filter(flag => 
		standardFlags.has(flag) || !flag.startsWith('\\')
	);
};

export const normalizeMessage = (
	msg: FetchMessageObject,
	mailbox: string,
	text?: string,
	html?: string,
	attachments?: AttachmentInfo[],
): NormalizedMessage => {
	const envelope = msg.envelope;
	
	const messageDate = envelope?.date || msg.internalDate;
	const parsedDate = typeof messageDate === 'string' ? new Date(messageDate) : messageDate;
	
	// Convert headers to Record<string, string> (incluindo Buffer)
	const headers: Record<string, string> = {};
	if (msg.headers) {
		if (Buffer.isBuffer(msg.headers)) {
			// Se headers vieram como Buffer, converter para string e parsear
			const headerString = msg.headers.toString();
			const headerLines = headerString.split('\n');
			for (const line of headerLines) {
				const colonIndex = line.indexOf(':');
				if (colonIndex > 0) {
					const key = line.substring(0, colonIndex).trim();
					const value = line.substring(colonIndex + 1).trim();
					headers[key] = value;
				}
			}
		} else if (typeof msg.headers === 'object') {
			// Se headers vieram como objeto, converter valores
			for (const [key, value] of Object.entries(msg.headers)) {
				headers[key] = Array.isArray(value) ? value.join(', ') : String(value);
			}
		}
	}
	
	const hasAttachments = msg.bodyStructure?.childNodes?.some(node => 
		node.disposition === 'attachment' || 
		node.type === 'application' ||
		(node.type === 'image' && node.disposition !== 'inline')
	) || false;

	return {
		id: msg.id || String(msg.uid),
		uid: msg.uid,
		mailbox,
		subject: envelope?.subject || undefined,
		from: normalizeAddresses(envelope?.from),
		to: normalizeAddresses(envelope?.to),
		cc: normalizeAddresses(envelope?.cc),
		bcc: normalizeAddresses(envelope?.bcc),
		date: parsedDate,
		size: msg.size || 0,
		flags: normalizeFlags(msg.flags || []),
		hasAttachments,
		attachments: hasAttachments ? attachments : undefined,
		snippet: createSnippet(text, html),
		headers,
		text: text || '',
		html: html || '',
	};
};

export const parseHeaderValue = (value?: string | string[]): string => {
	if (!value) return '';
	
	if (Array.isArray(value)) {
		return value.join(', ');
	}
	
	return String(value);
};

export const extractEmailFromString = (emailStr: string): string => {
	const match = emailStr.match(/<([^>]+)>/);
	return match?.[1] || emailStr.trim();
};

export const formatEmailAddress = (address: NormalizedAddress): string => {
	if (!address.name) {
		return address.address;
	}
	
	return `${address.name} <${address.address}>`;
};
