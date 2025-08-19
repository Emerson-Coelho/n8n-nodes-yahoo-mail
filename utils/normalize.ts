import type { FetchMessageObject } from 'imapflow';
import type { IDataObject } from 'n8n-workflow';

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
): NormalizedMessage => {
	const envelope = msg.envelope;
	
	const messageDate = envelope?.date || msg.internalDate;
	const parsedDate = typeof messageDate === 'string' ? new Date(messageDate) : messageDate;
	
	// Convert headers to Record<string, string>
	const headers: Record<string, string> = {};
	if (msg.headers && typeof msg.headers === 'object' && !Buffer.isBuffer(msg.headers)) {
		for (const [key, value] of Object.entries(msg.headers)) {
			headers[key] = Array.isArray(value) ? value.join(', ') : String(value);
		}
	}
	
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
		hasAttachments: msg.bodyStructure?.childNodes?.some(node => 
			node.disposition === 'attachment' || 
			node.type === 'application' ||
			(node.type === 'image' && node.disposition !== 'inline')
		) || false,
		snippet: createSnippet(text, html),
		headers,
		text,
		html,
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
