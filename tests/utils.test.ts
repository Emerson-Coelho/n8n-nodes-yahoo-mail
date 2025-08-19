import { normalizeAddress, normalizeAddresses, createSnippet, formatEmailAddress } from '../utils/normalize';
import { parseEmailAddresses, validateEmailAddress } from '../utils/smtp';
import { buildSearchQuery } from '../utils/imap';

describe('Normalize Utils', () => {
	describe('normalizeAddress', () => {
		it('should normalize string address', () => {
			const result = normalizeAddress('test@example.com');
			expect(result).toEqual({ address: 'test@example.com' });
		});

		it('should normalize address object', () => {
			const result = normalizeAddress({ name: 'Test User', address: 'test@example.com' });
			expect(result).toEqual({ name: 'Test User', address: 'test@example.com' });
		});
	});

	describe('createSnippet', () => {
		it('should create snippet from text', () => {
			const text = 'This is a long email content that should be truncated to create a snippet';
			const result = createSnippet(text, undefined, 50);
			expect(result.length).toBeLessThanOrEqual(53); // 50 + "..."
			expect(result.endsWith('...')).toBe(true);
		});

		it('should extract text from HTML', () => {
			const html = '<p>Hello <strong>World</strong></p>';
			const result = createSnippet(undefined, html);
			expect(result).toBe('Hello World');
		});
	});

	describe('formatEmailAddress', () => {
		it('should format address without name', () => {
			const address = { address: 'test@example.com' };
			const result = formatEmailAddress(address);
			expect(result).toBe('test@example.com');
		});

		it('should format address with name', () => {
			const address = { name: 'Test User', address: 'test@example.com' };
			const result = formatEmailAddress(address);
			expect(result).toBe('Test User <test@example.com>');
		});
	});
});

describe('SMTP Utils', () => {
	describe('validateEmailAddress', () => {
		it('should validate correct email', () => {
			expect(validateEmailAddress('test@example.com')).toBe(true);
			expect(validateEmailAddress('user.name+tag@domain.co.uk')).toBe(true);
		});

		it('should reject invalid email', () => {
			expect(validateEmailAddress('invalid-email')).toBe(false);
			expect(validateEmailAddress('test@')).toBe(false);
			expect(validateEmailAddress('@example.com')).toBe(false);
		});
	});

	describe('parseEmailAddresses', () => {
		it('should parse single email', () => {
			const result = parseEmailAddresses('test@example.com');
			expect(result).toEqual(['test@example.com']);
		});

		it('should parse multiple emails', () => {
			const result = parseEmailAddresses('test1@example.com, test2@example.com');
			expect(result).toEqual(['test1@example.com', 'test2@example.com']);
		});

		it('should filter invalid emails', () => {
			const result = parseEmailAddresses('test@example.com, invalid-email, test2@example.com');
			expect(result).toEqual(['test@example.com', 'test2@example.com']);
		});
	});
});

describe('IMAP Utils', () => {
	describe('buildSearchQuery', () => {
		it('should build query for unread emails', () => {
			const result = buildSearchQuery({ unread: true });
			expect(result).toContain('UNSEEN');
		});

		it('should build query for flagged emails', () => {
			const result = buildSearchQuery({ flagged: true });
			expect(result).toContain('FLAGGED');
		});

		it('should build query with search text', () => {
			const result = buildSearchQuery({ search: 'important' });
			expect(result).toContain('SUBJECT');
			expect(result).toContain('important');
		});

		it('should return ALL for empty options', () => {
			const result = buildSearchQuery({});
			expect(result).toEqual(['ALL']);
		});
	});
});
