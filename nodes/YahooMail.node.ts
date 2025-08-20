import type {
	ICredentialsDecrypted,
	ICredentialTestFunctions,
	IDataObject,
	IExecuteFunctions,
	INodeCredentialTestResult,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	ILoadOptionsFunctions,
	INodePropertyOptions,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

import { ImapFlow } from 'imapflow';
import type { Transporter } from 'nodemailer';
import { 
	createImapConfig, 
	connectImap, 
	fetchMessages, 
	fetchMessageByUid,
	getAttachments,
	downloadAttachment,
	markMessage,
	moveMessage,
	deleteMessage,
	listMailboxes,
	createMailbox,
	deleteMailbox,
	emptyTrash,
	normalizeMailboxName,
} from '../utils/imap';
import { 
	createSmtpConfig, 
	createTransporter, 
	sendEmail, 
	prepareReplyEmail, 
	prepareForwardEmail,
	parseEmailAddresses,
} from '../utils/smtp';
import type { SearchOptions, AttachmentInfo } from '../utils/imap';
import type { EmailOptions, ReplyOptions, ForwardOptions } from '../utils/smtp';

export class YahooMail implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yahoo Mail',
		name: 'yahooMail',
		icon: 'file:icons/yahoo.svg',
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Gerenciar emails do Yahoo Mail via IMAP/SMTP',
		defaults: {
			name: 'Yahoo Mail',
		},
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{
				name: 'yahooAppPasswordApi',
				required: true,
				testedBy: 'testConnection',
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Message',
						value: 'message',
					},
					{
						name: 'Mailbox',
						value: 'mailbox',
					},
				],
				default: 'message',
			},
			// MESSAGE OPERATIONS
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['message'],
					},
				},
				options: [
					{
						name: 'List',
						value: 'list',
						description: 'Listar mensagens',
						action: 'Listar mensagens',
					},
					{
						name: 'Get',
						value: 'get',
						description: 'Obter uma mensagem específica',
						action: 'Obter uma mensagem',
					},
					{
						name: 'Get Raw',
						value: 'getRaw',
						description: 'Obter mensagem em formato RFC822',
						action: 'Obter mensagem raw',
					},
					{
						name: 'Get Attachments',
						value: 'getAttachments',
						description: 'Listar anexos de uma mensagem',
						action: 'Listar anexos',
					},
					{
						name: 'Download Attachment',
						value: 'downloadAttachment',
						description: 'Baixar anexo específico',
						action: 'Baixar anexo',
					},
					{
						name: 'Mark',
						value: 'mark',
						description: 'Marcar mensagem com flags',
						action: 'Marcar mensagem',
					},
					{
						name: 'Move',
						value: 'move',
						description: 'Mover mensagem para outra pasta',
						action: 'Mover mensagem',
					},
					{
						name: 'Delete',
						value: 'delete',
						description: 'Excluir mensagem',
						action: 'Excluir mensagem',
					},
					{
						name: 'Send',
						value: 'send',
						description: 'Enviar nova mensagem',
						action: 'Enviar mensagem',
					},
					{
						name: 'Reply',
						value: 'reply',
						description: 'Responder mensagem',
						action: 'Responder mensagem',
					},
					{
						name: 'Forward',
						value: 'forward',
						description: 'Encaminhar mensagem',
						action: 'Encaminhar mensagem',
					},
				],
				default: 'list',
			},
			// MAILBOX OPERATIONS
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['mailbox'],
					},
				},
				options: [
					{
						name: 'List',
						value: 'list',
						description: 'Listar pastas de email',
						action: 'Listar pastas',
					},
					{
						name: 'Create',
						value: 'create',
						description: 'Criar nova pasta',
						action: 'Criar pasta',
					},
					{
						name: 'Delete',
						value: 'delete',
						description: 'Excluir pasta',
						action: 'Excluir pasta',
					},
					{
						name: 'Empty Trash',
						value: 'emptyTrash',
						description: 'Esvaziar lixeira',
						action: 'Esvaziar lixeira',
					},
				],
				default: 'list',
			},
			// COMMON FIELDS
			{
				displayName: 'Mailbox',
				name: 'mailbox',
				type: 'options',
				typeOptions: {
					loadOptionsMethod: 'getMailboxes',
				},
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['list', 'get', 'getRaw', 'getAttachments', 'downloadAttachment', 'mark', 'move', 'delete'],
					},
				},
				description: 'Pasta de email para operar',
			},
			{
				displayName: 'Message UID',
				name: 'uid',
				type: 'number',
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['get', 'getRaw', 'getAttachments', 'downloadAttachment', 'mark', 'move', 'delete', 'reply', 'forward'],
					},
				},
				description: 'UID da mensagem',
			},
			// LIST MESSAGE FIELDS
			{
				displayName: 'Options',
				name: 'listOptions',
				type: 'collection',
				placeholder: 'Adicionar Opção',
				default: {},
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['list'],
					},
				},
				options: [
					{
						displayName: 'Search',
						name: 'search',
						type: 'string',
						default: '',
						description: 'Texto para buscar no assunto/corpo',
					},
					{
						displayName: 'Since',
						name: 'since',
						type: 'dateTime',
						default: '',
						description: 'Buscar mensagens desde esta data',
					},
					{
						displayName: 'Before',
						name: 'before',
						type: 'dateTime',
						default: '',
						description: 'Buscar mensagens antes desta data',
					},
					{
						displayName: 'Unread Only',
						name: 'unread',
						type: 'boolean',
						default: false,
						description: 'Apenas mensagens não lidas',
					},
					{
						displayName: 'Flagged Only',
						name: 'flagged',
						type: 'boolean',
						default: false,
						description: 'Apenas mensagens sinalizadas',
					},
					{
						displayName: 'Has Attachments',
						name: 'hasAttachment',
						type: 'boolean',
						default: false,
						description: 'Apenas mensagens com anexos',
					},
					{
						displayName: 'Limit',
						name: 'limit',
						type: 'number',
						default: 50,
						description: 'Máximo de mensagens para retornar',
						typeOptions: {
							minValue: 1,
							maxValue: 1000,
						},
					},
					{
						displayName: 'Offset',
						name: 'offset',
						type: 'number',
						default: 0,
						description: 'Número de mensagens para pular',
					},
				],
			},
			// DOWNLOAD ATTACHMENT FIELDS
			{
				displayName: 'Part ID',
				name: 'partId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['downloadAttachment'],
					},
				},
				description: 'ID da parte do anexo para baixar',
			},
			// MARK FIELDS
			{
				displayName: 'Flags',
				name: 'flags',
				type: 'collection',
				placeholder: 'Adicionar Flag',
				default: {},
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['mark'],
					},
				},
				options: [
					{
						displayName: 'Seen (Lida)',
						name: 'seen',
						type: 'boolean',
						default: true,
					},
					{
						displayName: 'Flagged (Sinalizada)',
						name: 'flagged',
						type: 'boolean',
						default: false,
					},
					{
						displayName: 'Answered (Respondida)',
						name: 'answered',
						type: 'boolean',
						default: false,
					},
				],
			},
			// MOVE FIELDS
			{
				displayName: 'To Mailbox',
				name: 'toMailbox',
				type: 'options',
				typeOptions: {
					loadOptionsMethod: 'getMailboxes',
				},
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['move'],
					},
				},
				description: 'Pasta de destino',
			},
			// DELETE FIELDS
			{
				displayName: 'Hard Delete',
				name: 'hardDelete',
				type: 'boolean',
				default: false,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['delete'],
					},
				},
				description: 'Excluir permanentemente (true) ou mover para lixeira (false)',
			},
			// SEND FIELDS
			{
				displayName: 'To',
				name: 'to',
				type: 'string',
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['send'],
					},
				},
				description: 'Destinatários (separados por vírgula)',
			},
			{
				displayName: 'Subject',
				name: 'subject',
				type: 'string',
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['send'],
					},
				},
				description: 'Assunto do email',
			},
			{
				displayName: 'Message',
				name: 'message',
				type: 'string',
				typeOptions: {
					rows: 5,
				},
				default: '',
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['send', 'reply', 'forward'],
					},
				},
				description: 'Corpo da mensagem (texto)',
			},
			{
				displayName: 'HTML Message',
				name: 'htmlMessage',
				type: 'string',
				typeOptions: {
					rows: 5,
				},
				default: '',
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['send', 'reply', 'forward'],
					},
				},
				description: 'Corpo da mensagem (HTML)',
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Adicionar Campo',
				default: {},
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['send'],
					},
				},
				options: [
					{
						displayName: 'CC',
						name: 'cc',
						type: 'string',
						default: '',
						description: 'Cópias (separadas por vírgula)',
					},
					{
						displayName: 'BCC',
						name: 'bcc',
						type: 'string',
						default: '',
						description: 'Cópias ocultas (separadas por vírgula)',
					},
					{
						displayName: 'From',
						name: 'from',
						type: 'string',
						default: '',
						description: 'Remetente (opcional)',
					},
				],
			},
			// REPLY FIELDS
			{
				displayName: 'Reply All',
				name: 'replyAll',
				type: 'boolean',
				default: false,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['reply'],
					},
				},
				description: 'Responder para todos os destinatários',
			},
			// FORWARD FIELDS
			{
				displayName: 'Forward To',
				name: 'forwardTo',
				type: 'string',
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['message'],
						operation: ['forward'],
					},
				},
				description: 'Destinatários para encaminhar (separados por vírgula)',
			},
			// MAILBOX FIELDS
			{
				displayName: 'Mailbox Name',
				name: 'mailboxName',
				type: 'string',
				default: '',
				required: true,
				displayOptions: {
					show: {
						resource: ['mailbox'],
						operation: ['create', 'delete'],
					},
				},
				description: 'Nome da pasta',
			},
		],
	};

	methods = {
		credentialTest: {
			async testConnection(
				// eslint-disable-next-line no-unused-vars
				this: ICredentialTestFunctions,
				credential: ICredentialsDecrypted,
			): Promise<INodeCredentialTestResult> {
				const credentials = credential.data!;

				try {
					// Testar IMAP
					const imapConfig = createImapConfig(credentials);
					const imapClient = await connectImap(imapConfig);
					await imapClient.list();
					await imapClient.logout();

					// Testar SMTP
					const smtpConfig = createSmtpConfig(credentials);
					const smtpTransporter = createTransporter(smtpConfig);
					await smtpTransporter.verify();
					smtpTransporter.close();

					return {
						status: 'OK',
						message: 'Conexão IMAP/SMTP realizada com sucesso',
					};
				} catch (error) {
					return {
						status: 'Error',
						message: `Falha na conexão: ${(error as Error).message}`,
					};
				}
			},
		},
		loadOptions: {
			async getMailboxes(
				// eslint-disable-next-line no-unused-vars
				this: ILoadOptionsFunctions,
			): Promise<INodePropertyOptions[]> {
				const credentials = await this.getCredentials('yahooAppPasswordApi');
				
				try {
					const config = createImapConfig(credentials);
					const client = await connectImap(config);
					
					// Listar todas as pastas disponíveis
					const mailboxes = await listMailboxes(client);
					await client.logout();
					
					// Converter para formato esperado pelo n8n
					const options: INodePropertyOptions[] = mailboxes.map((mailbox) => ({
						name: mailbox,
						value: mailbox,
						description: `Pasta: ${mailbox}`,
					}));
					
					// Garantir que a caixa de entrada está sempre no topo
					const inboxVariants = ['INBOX', 'Inbox', 'CAIXA DE ENTRADA', 'Caixa de Entrada', 'Bandeja de Entrada'];
					const inboxIndex = options.findIndex(opt => inboxVariants.includes(String(opt.value)));
					if (inboxIndex > 0) {
						const inboxOption = options.splice(inboxIndex, 1)[0];
						options.unshift(inboxOption);
					}
					
					return options;
					
				} catch (error) {
					// Fallback com pastas comuns (múltiplos idiomas)
					return [
						{ name: 'CAIXA DE ENTRADA', value: 'CAIXA DE ENTRADA', description: 'Caixa de entrada principal (PT)' },
						{ name: 'Inbox', value: 'Inbox', description: 'Caixa de entrada principal (EN)' },
						{ name: 'INBOX', value: 'INBOX', description: 'Caixa de entrada padrão' },
						{ name: 'Bulk', value: 'Bulk', description: 'Spam/Bulk (Yahoo)' },
						{ name: 'Volume', value: 'Volume', description: 'Spam/Volume (Yahoo PT)' },
						{ name: 'Enviado', value: 'Enviado', description: 'Mensagens enviadas (PT)' },
						{ name: 'Sent', value: 'Sent', description: 'Mensagens enviadas (EN)' },
						{ name: 'Rascunho', value: 'Rascunho', description: 'Rascunhos (PT)' },
						{ name: 'Drafts', value: 'Drafts', description: 'Rascunhos (EN)' },
						{ name: 'Lixo', value: 'Lixo', description: 'Lixeira (PT)' },
						{ name: 'Trash', value: 'Trash', description: 'Lixeira (EN)' },
					];
				}
			},
		},
	};

	async execute(
		// eslint-disable-next-line no-unused-vars
		this: IExecuteFunctions,
	): Promise<INodeExecutionData[][]> {
		const credentials = await this.getCredentials('yahooAppPasswordApi');
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;

		let client: ImapFlow | null = null;
		let transporter: Transporter | null = null;

		try {
			const returnData: INodeExecutionData[] = [];

			if (resource === 'message') {
				if (['send', 'reply', 'forward'].includes(operation)) {
					// Operações SMTP
					const smtpConfig = createSmtpConfig(credentials);
					transporter = createTransporter(smtpConfig);
				}

				if (['list', 'get', 'getRaw', 'getAttachments', 'downloadAttachment', 'mark', 'move', 'delete', 'reply', 'forward'].includes(operation)) {
					// Operações IMAP
					const imapConfig = createImapConfig(credentials);
					client = await connectImap(imapConfig);
				}

				// Process each input item
				const items = this.getInputData();
				for (let i = 0; i < items.length; i++) {

					if (operation === 'list') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const options = this.getNodeParameter('listOptions', i, {}) as IDataObject;

						const searchOptions: SearchOptions = {
							search: options.search as string,
							since: options.since ? new Date(options.since as string) : undefined,
							before: options.before ? new Date(options.before as string) : undefined,
							unread: options.unread as boolean,
							flagged: options.flagged as boolean,
							hasAttachment: options.hasAttachment as boolean,
							limit: options.limit as number,
							offset: options.offset as number,
						};

						const messages = await fetchMessages(client!, mailbox, searchOptions, false);
						returnData.push({ json: { messages } });
						continue;

					} else if (operation === 'get') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const uid = this.getNodeParameter('uid', i) as number;

						const message = await fetchMessageByUid(client!, mailbox, uid, true);
						if (!message) {
							throw new NodeOperationError(this.getNode(), `Message with UID ${uid} not found`);
						}

						// Garantir que attachments sejam incluídos se existirem
						if (message.hasAttachments) {
							// Re-fetch com body structure para anexos  
							await client!.mailboxOpen(normalizeMailboxName(mailbox));
							const messages = client!.fetch(String(uid), { bodyStructure: true }, { uid: true });
							
							for await (const msg of messages) {
								const attachments = getAttachments(msg.bodyStructure);
								(message as any).attachments = attachments;
								break;
							}
						}

						returnData.push({ json: message });
						continue;

					} else if (operation === 'getRaw') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const uid = this.getNodeParameter('uid', i) as number;

						await client!.mailboxOpen(normalizeMailboxName(mailbox));
						const { content } = await client!.download(String(uid), 'TEXT', { uid: true });
						
						// Convert content to Buffer if needed
						const buffer = Buffer.isBuffer(content) ? content : Buffer.from(String(content));
						
						returnData.push({ 
							json: { uid, mailbox },
							binary: {
								data: {
									data: buffer.toString('base64'),
									mimeType: 'message/rfc822',
									fileName: `message-${uid}.eml`,
								},
							},
						});
						continue;

					} else if (operation === 'getAttachments') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const uid = this.getNodeParameter('uid', i) as number;

						const message = await fetchMessageByUid(client!, mailbox, uid, false);
						if (!message) {
							throw new NodeOperationError(this.getNode(), `Message with UID ${uid} not found`);
						}

						// Re-fetch with body structure for attachments
						await client!.mailboxOpen(normalizeMailboxName(mailbox));
						const messages = client!.fetch(String(uid), { bodyStructure: true }, { uid: true });
						
						for await (const msg of messages) {
							const attachments = getAttachments(msg.bodyStructure);
							returnData.push({ json: { uid, attachments } });
							break;
						}
						continue;

					} else if (operation === 'downloadAttachment') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const uid = this.getNodeParameter('uid', i) as number;
						const partId = this.getNodeParameter('partId', i) as string;

						const content = await downloadAttachment(client!, mailbox, uid, partId);
						
						// Get attachment info for metadata
						await client!.mailboxOpen(normalizeMailboxName(mailbox));
						const messages = client!.fetch(String(uid), { bodyStructure: true }, { uid: true });
						
						let attachment: AttachmentInfo | null = null;
						for await (const msg of messages) {
							const attachments = getAttachments(msg.bodyStructure);
							attachment = attachments.find(att => att.partId === partId) || null;
							break;
						}

						returnData.push({ 
							json: { uid, partId, size: content.length },
							binary: {
								data: {
									data: content.toString('base64'),
									mimeType: attachment?.mimeType || 'application/octet-stream',
									fileName: attachment?.fileName || `attachment-${partId}`,
								},
							},
						});
						continue;

					} else if (operation === 'mark') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const uid = this.getNodeParameter('uid', i) as number;
						const flags = this.getNodeParameter('flags', i, {}) as IDataObject;

						await markMessage(client!, mailbox, uid, {
							seen: flags.seen as boolean,
							flagged: flags.flagged as boolean,
							answered: flags.answered as boolean,
						});

						returnData.push({ json: { uid, mailbox, success: true } });
						continue;

					} else if (operation === 'move') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const uid = this.getNodeParameter('uid', i) as number;
						const toMailbox = this.getNodeParameter('toMailbox', i) as string;

						await moveMessage(client!, mailbox, uid, toMailbox);
						returnData.push({ json: { uid, from: mailbox, to: toMailbox, success: true } });
						continue;

					} else if (operation === 'delete') {
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const uid = this.getNodeParameter('uid', i) as number;
						const hardDelete = this.getNodeParameter('hardDelete', i, false) as boolean;

						await deleteMessage(client!, mailbox, uid, hardDelete);
						returnData.push({ json: { uid, mailbox, hardDelete, success: true } });
						continue;

					} else if (operation === 'send') {
						const to = this.getNodeParameter('to', i) as string;
						const subject = this.getNodeParameter('subject', i) as string;
						const message = this.getNodeParameter('message', i, '') as string;
						const htmlMessage = this.getNodeParameter('htmlMessage', i, '') as string;
						const additionalFields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;

						const emailOptions: EmailOptions = {
							from: additionalFields.from as string || credentials.email as string,
							to: parseEmailAddresses(to),
							cc: additionalFields.cc ? parseEmailAddresses(additionalFields.cc as string) : undefined,
							bcc: additionalFields.bcc ? parseEmailAddresses(additionalFields.bcc as string) : undefined,
							subject,
							text: message || undefined,
							html: htmlMessage || undefined,
						};

						const result = await sendEmail(transporter!, emailOptions);
						returnData.push({ json: { ...result, success: true } });
						continue;

					} else if (operation === 'reply') {
						const uid = this.getNodeParameter('uid', i) as number;
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const replyAll = this.getNodeParameter('replyAll', i, false) as boolean;
						const message = this.getNodeParameter('message', i, '') as string;
						const htmlMessage = this.getNodeParameter('htmlMessage', i, '') as string;

						// Get original message
						const originalMessage = await fetchMessageByUid(client!, mailbox, uid, false);
						if (!originalMessage) {
							throw new NodeOperationError(this.getNode(), `Message with UID ${uid} not found`);
						}

						const replyOptions: ReplyOptions = {
							replyAll,
							text: message || undefined,
							html: htmlMessage || undefined,
						};

						const emailOptions = prepareReplyEmail(originalMessage, replyOptions, credentials.email as string);
						const result = await sendEmail(transporter!, emailOptions);
						returnData.push({ json: { ...result, originalUid: uid, success: true } });
						continue;

					} else if (operation === 'forward') {
						const uid = this.getNodeParameter('uid', i) as number;
						const mailbox = this.getNodeParameter('mailbox', i) as string;
						const forwardTo = this.getNodeParameter('forwardTo', i) as string;
						const message = this.getNodeParameter('message', i, '') as string;
						const htmlMessage = this.getNodeParameter('htmlMessage', i, '') as string;

						// Get original message
						const originalMessage = await fetchMessageByUid(client!, mailbox, uid, true);
						if (!originalMessage) {
							throw new NodeOperationError(this.getNode(), `Message with UID ${uid} not found`);
						}

						const forwardOptions: ForwardOptions = {
							to: parseEmailAddresses(forwardTo),
							noteText: message || undefined,
							noteHtml: htmlMessage || undefined,
						};

						const emailOptions = prepareForwardEmail(originalMessage, forwardOptions);
						const result = await sendEmail(transporter!, emailOptions);
						returnData.push({ json: { ...result, originalUid: uid, success: true } });
						continue;
					}
				}

			} else if (resource === 'mailbox') {
				const imapConfig = createImapConfig(credentials);
				client = await connectImap(imapConfig);

				if (operation === 'list') {
					const mailboxes = await listMailboxes(client);
					returnData.push({ json: { mailboxes } });

				} else if (operation === 'create') {
					const mailboxName = this.getNodeParameter('mailboxName', 0) as string;
					await createMailbox(client, mailboxName);
					returnData.push({ json: { mailbox: mailboxName, success: true } });

				} else if (operation === 'delete') {
					const mailboxName = this.getNodeParameter('mailboxName', 0) as string;
					await deleteMailbox(client, mailboxName);
					returnData.push({ json: { mailbox: mailboxName, success: true } });

				} else if (operation === 'emptyTrash') {
					await emptyTrash(client);
					returnData.push({ json: { success: true } });
				}
			}

			return [returnData];

		} catch (error) {
			throw new NodeApiError(this.getNode(), error as any);
		} finally {
			// Cleanup connections
			if (client) {
				try {
					await client.logout();
				} catch (error) {
					// Ignore cleanup errors
				}
			}
			if (transporter) {
				try {
					transporter.close();
				} catch (error) {
					// Ignore cleanup errors
				}
			}
		}
	}
}
