import type {
	ICredentialsDecrypted,
	ICredentialTestFunctions,
	IDataObject,
	INodeCredentialTestResult,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	ITriggerFunctions,
	ITriggerResponse,
	ILoadOptionsFunctions,
	INodePropertyOptions,
} from 'n8n-workflow';

import { ImapFlow } from 'imapflow';
import { createImapConfig, connectImap, buildSearchQuery, listMailboxes, normalizeMailboxName, getAttachments, extractTextAndHtml } from '../utils/imap';
import type { SearchOptions, AttachmentInfo } from '../utils/imap';

// Função para extrair informações de anexos
const extractAttachmentsInfo = (bodyStructure: any): AttachmentInfo[] => {
	return getAttachments(bodyStructure);
};

export class YahooMailTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yahoo Mail Trigger',
		name: 'yahooMailTrigger',
		icon: 'file:yahoo.png',
		group: ['trigger'],
		version: 1,
		description: 'Escuta novos emails no Yahoo Mail via IMAP',
		defaults: {
			name: 'Yahoo Mail Trigger',
		},
		inputs: [],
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
				displayName: 'Mailboxes',
				name: 'mailboxes',
				type: 'multiOptions',
				typeOptions: {
					loadOptionsMethod: 'getMailboxes',
				},
				default: [],
				required: true,
				description: 'Pastas de email para monitorar (selecione uma ou múltiplas)',
			},
			{
				displayName: 'Filtros',
				name: 'filters',
				type: 'collection',
				placeholder: 'Adicionar Filtro',
				default: {},
				options: [
					{
						displayName: 'Apenas Não Lidos',
						name: 'unread',
						type: 'boolean',
						default: true,
						description: 'Escutar apenas emails não lidos',
					},
					{
						displayName: 'Desde',
						name: 'since',
						type: 'dateTime',
						default: '',
						description: 'Escutar emails desde esta data',
					},
					{
						displayName: 'Busca',
						name: 'search',
						type: 'string',
						default: '',
						placeholder: 'texto para buscar',
						description: 'Filtrar emails que contenham este texto',
					},
					{
						displayName: 'Com Anexos',
						name: 'hasAttachment',
						type: 'boolean',
						default: false,
						description: 'Escutar apenas emails com anexos',
					},
				],
			},
			{
				displayName: 'Comportamento',
				name: 'behavior',
				type: 'collection',
				placeholder: 'Adicionar Opção',
				default: {},
				options: [
					{
						displayName: 'Marcar como Lido',
						name: 'markAsSeen',
						type: 'boolean',
						default: false,
						description: 'Marcar emails como lidos após processar',
					},
					{
						displayName: 'Intervalo de Verificação (seg)',
						name: 'idlePingInterval',
						type: 'number',
						default: 10,
						description: 'Intervalo para verificar novos emails (mínimo 10 segundos para evitar rate limit)',
						typeOptions: {
							minValue: 10,
							maxValue: 1800,
						},
					},
					{
						displayName: 'Backoff Inicial (ms)',
						name: 'reconnectBackoff',
						type: 'number',
						default: 1000,
						description: 'Tempo inicial de espera para reconexão',
						typeOptions: {
							minValue: 500,
							maxValue: 60000,
						},
					},
				],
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
					const config = createImapConfig(credentials);
					const client = await connectImap(config);
					
					// Testar listagem de mailboxes
					await client.list();
					await client.logout();

					return {
						status: 'OK',
						message: 'Conexão realizada com sucesso',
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
					
					// eslint-disable-next-line no-console
					console.log(`[Yahoo Mail Trigger] Pastas encontradas:`, mailboxes);
					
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
					
					// Adicionar algumas pastas comuns do Yahoo se não existirem
					const commonFolders = ['Sent', 'Drafts', 'Trash', 'Bulk', 'Spam'];
					commonFolders.forEach(folder => {
						if (!options.find(opt => opt.value === folder)) {
							options.push({
								name: `${folder} (se existir)`,
								value: folder,
								description: `Pasta comum: ${folder}`,
							});
						}
					});
					
					return options;
					
				} catch (error) {
					// eslint-disable-next-line no-console
					console.error('[Yahoo Mail Trigger] Erro ao carregar pastas:', error);
					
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

	async trigger(
		// eslint-disable-next-line no-unused-vars
		this: ITriggerFunctions,
	): Promise<ITriggerResponse> {
		const credentials = await this.getCredentials('yahooAppPasswordApi');
		const selectedMailboxes = this.getNodeParameter('mailboxes') as string[];
		const filters = this.getNodeParameter('filters', {}) as IDataObject;
		const behavior = this.getNodeParameter('behavior', {}) as IDataObject;

		// Validar se pelo menos uma mailbox foi selecionada
		if (!selectedMailboxes || selectedMailboxes.length === 0) {
			throw new Error('Pelo menos uma pasta de email deve ser selecionada. Clique no campo "Mailboxes" e escolha suas pastas.');
		}

		// Usar UTC para evitar problemas de timezone
		const triggerStartTime = new Date().getTime(); // UTC timestamp
		const triggerStartUTC = new Date(triggerStartTime).toISOString();

		// Validar credenciais básicas antes de conectar
		if (!credentials.email || !credentials.appPassword) {
			throw new Error('Credenciais incompletas. Verifique email e App Password nas configurações.');
		}

		const searchOptions: SearchOptions = {
			unread: filters.unread as boolean ?? true,
			since: filters.since ? new Date(filters.since as string) : undefined,
			search: filters.search as string,
			hasAttachment: filters.hasAttachment as boolean,
		};

		const markAsSeen = behavior.markAsSeen as boolean ?? false;
		const idlePingInterval = (behavior.idlePingInterval as number ?? 10) * 1000;
		const initialBackoff = behavior.reconnectBackoff as number ?? 5000; // Aumentar para 5 segundos inicial

		// eslint-disable-next-line no-console
		console.log(`[Yahoo Mail Trigger] 🚀 ATIVADO (UTC): ${triggerStartUTC}`);
		// eslint-disable-next-line no-console
		console.log(`[Yahoo Mail Trigger] 🕐 Timezone Local: ${new Date().toLocaleString()}`);
		// eslint-disable-next-line no-console
		console.log(`[Yahoo Mail Trigger] Monitorando pastas:`, selectedMailboxes);
		// eslint-disable-next-line no-console
		console.log(`[Yahoo Mail Trigger] ⚠️ APENAS emails NOVOS serão processados (chegaram após ativação)`);
		// eslint-disable-next-line no-console
		console.log(`[Yahoo Mail Trigger] ⏰ Intervalo configurado: ${idlePingInterval/1000}s`);

		let client: ImapFlow;
		let isConnected = false;
		let reconnectTimeout: any;
		let pingInterval: any;
		let currentBackoff = initialBackoff;
		let connectionAttempts = 0;
		let lastConnectionAttempt = 0;

		const config = createImapConfig(credentials);

		const processedMessages = new Set<string>(); // Track processed UIDs (folder:uid format)
		let isFirstRun = true; // Flag para primeira execução
		// Baseline robusta por pasta usando UIDNEXT e último UID visto
		const baselineUidNextByFolder = new Map<string, number>();
		const lastSeenUidByFolder = new Map<string, number>();

		// Inicializa baseline por UID por pasta sem disparar eventos
		const initializeBaseline = async (): Promise<void> => {
			for (const folder of selectedMailboxes) {
				if (!isConnected || !client) return;
				try {
					const imapFolderName = normalizeMailboxName(folder);
					const mailbox = await client.mailboxOpen(imapFolderName, { readOnly: true });
					const opened = (mailbox && typeof mailbox === 'object') ? (mailbox as any) : (client.mailbox && typeof client.mailbox === 'object' ? (client.mailbox as any) : undefined);
					const uidNext = Number(opened?.uidNext ?? 1);
					baselineUidNextByFolder.set(folder, uidNext);
					lastSeenUidByFolder.set(folder, uidNext - 1);
					// eslint-disable-next-line no-console
					console.log(`[Yahoo Mail Trigger] 📌 Baseline UIDNEXT para ${folder}: ${uidNext}`);
				} catch (err) {
					// eslint-disable-next-line no-console
					console.warn(`[Yahoo Mail Trigger] Não foi possível inicializar baseline para ${folder}:`, err);
				}
			}
			isFirstRun = false;
			// eslint-disable-next-line no-console
			console.log('[Yahoo Mail Trigger] ✅ Baseline por UID estabelecida. Monitorando UIDs acima do UIDNEXT inicial.');
		};
		
		const checkForNewEmails = async (): Promise<void> => {
			// Verificação rigorosa se deve continuar
			if (!isConnected || !client) {
				// eslint-disable-next-line no-console
				console.log('[Yahoo Mail Trigger] ⏹️ Verificação cancelada - trigger parado');
				return;
			}
			
			try {
				// Usar as mailboxes selecionadas pelo usuário
				const foldersToCheck = [...selectedMailboxes];
				
				// eslint-disable-next-line no-console
				console.log(`[Yahoo Mail Trigger] Verificando pastas:`, foldersToCheck);
				
				for (const folder of foldersToCheck) {
					// Verificar se ainda deve continuar
					if (!isConnected || !client) {
						// eslint-disable-next-line no-console
						console.log('[Yahoo Mail Trigger] ⏹️ Loop de pastas cancelado - trigger parado');
						return;
					}
					
					try {
						// Converter nome da interface para nome IMAP real
						const imapFolderName = normalizeMailboxName(folder);
						await client.mailboxOpen(imapFolderName, { readOnly: !markAsSeen });
						
						// eslint-disable-next-line no-console
						console.log(`[Yahoo Mail Trigger] Abrindo pasta: ${folder} → ${imapFolderName}`);
						
						// Buscar APENAS emails com UID acima do último visto (mais confiável que horário)
						const lastSeen = lastSeenUidByFolder.get(folder) ?? baselineUidNextByFolder.get(folder) ?? 0;
						const searchQuery: any = { ...buildSearchQuery(searchOptions) };
						if (!filters.since) delete searchQuery.since; // não force since se usuário não pediu
						searchQuery.uid = `${lastSeen + 1}:*`;
						
						// eslint-disable-next-line no-console
						console.log(`[Yahoo Mail Trigger] Buscando emails por UID > ${lastSeen} em ${folder}`);

						const searchResult = await client.search(searchQuery);
						
						if (searchResult && Array.isArray(searchResult) && searchResult.length > 0) {
							// eslint-disable-next-line no-console
							console.log(`[Yahoo Mail Trigger] Encontrados ${searchResult.length} emails em ${folder}`);
							
							// Buscar detalhes dos emails com corpo completo
							const fetchQuery = {
								uid: true,
								envelope: true,
								bodyStructure: true,
								size: true,
								flags: true,
								internalDate: true,
								headers: true,
								bodyParts: ['TEXT', 'HEADER']
							};
							
							const sequenceString = searchResult.join(',');
							
							for await (const msg of client.fetch(sequenceString, fetchQuery)) {
								// Verificar se ainda deve continuar processando
								if (!isConnected) {
									// eslint-disable-next-line no-console
									console.log('[Yahoo Mail Trigger] ⏹️ Processamento de mensagens cancelado - trigger parado');
									return;
								}
								
								// Criar ID único com pasta e UID
								const messageId = `${folder}:${msg.uid}`;
								
								// Verificar se já processamos esta mensagem
								if (processedMessages.has(messageId)) continue;
								
								// IMPORTANTE: Apenas emails NOVOS (chegaram após trigger ativado)
								const emailDate = msg.envelope?.date || msg.internalDate;
								const emailTimestamp = emailDate ? new Date(emailDate).getTime() : 0;
								const emailUTC = new Date(emailTimestamp).toISOString();
								
								// eslint-disable-next-line no-console
								console.log(`[Yahoo Mail Trigger] 📧 Email: ${msg.envelope?.subject} - Data: ${emailUTC} - Trigger: ${triggerStartUTC}`);
								
								if (emailTimestamp < triggerStartTime && !filters.since) {
									// eslint-disable-next-line no-console
									console.log(`[Yahoo Mail Trigger] ⏪ Ignorando email antigo: ${msg.envelope?.subject} (${emailUTC} < ${triggerStartUTC})`);
									// Adicionar ao cache para não processar depois
									processedMessages.add(messageId);
									continue;
								}
								
								// Se é primeira execução, apenas adicionar ao cache (não disparar)
								if (isFirstRun) {
									// eslint-disable-next-line no-console
									console.log(`[Yahoo Mail Trigger] 📋 Baseline: Adicionando ao cache ${msg.envelope?.subject} (não disparando)`);
									processedMessages.add(messageId);
									continue;
								}
								
								// Normalizar mensagem com corpo completo
								let text: string | undefined;
								let html: string | undefined;
								
								// Extrair texto e HTML do corpo usando bodyStructure
								if (msg.bodyParts && msg.bodyStructure) {
									const extractedContent = extractTextAndHtml(msg.bodyStructure, msg.bodyParts);
									text = extractedContent.text;
									html = extractedContent.html;
									
									// Se não encontrou texto mas tem HTML, extrair texto básico
									if (!text && html) {
										text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
									}
								}
								
								// Converter headers de Buffer para objeto string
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
								
								// Extrair anexos se existirem
								let attachments: any[] = [];
								const hasAttachments = !!msg.bodyStructure?.childNodes?.length;
								
								if (hasAttachments && msg.bodyStructure) {
									attachments = extractAttachmentsInfo(msg.bodyStructure);
								}
								
								// Usar a função normalizeMessage do utils  
								const normalizedMessage = {
									id: msg.id || String(msg.uid),
									uid: msg.uid,
									mailbox: folder,
									subject: msg.envelope?.subject || '',
									from: msg.envelope?.from?.map((addr: any) => ({
										name: addr.name || '',
										address: addr.address || String(addr)
									})) || [],
									to: msg.envelope?.to?.map((addr: any) => ({
										name: addr.name || '',
										address: addr.address || String(addr)
									})) || [],
									cc: msg.envelope?.cc?.map((addr: any) => ({
										name: addr.name || '',
										address: addr.address || String(addr)
									})) || [],
									date: msg.envelope?.date || msg.internalDate,
									size: msg.size || 0,
									flags: Array.from(msg.flags || []),
									hasAttachments,
									attachments: hasAttachments ? attachments : undefined,
									text: text || '',
									html: html || '',
									headers,
									snippet: text?.substring(0, 150) || html?.replace(/<[^>]*>/g, ' ').substring(0, 150) || ''
								};
								
								// Emitir evento
								const executionData: INodeExecutionData = {
									json: normalizedMessage as IDataObject,
								};
								
								// eslint-disable-next-line no-console
								console.log(`[Yahoo Mail Trigger] 🚀 NOVO EMAIL DETECTADO: ${normalizedMessage.subject} (${emailUTC})`);
								
								this.emit([[executionData]]);
								
								// Marcar como processado
								processedMessages.add(messageId);
								// Atualizar último UID visto para a pasta
								const currentMax = lastSeenUidByFolder.get(folder) ?? 0;
								if (typeof msg.uid === 'number' && msg.uid > currentMax) {
									lastSeenUidByFolder.set(folder, msg.uid);
								}
								
								// Marcar como lido se solicitado
								if (markAsSeen) {
									await client.messageFlagsAdd(String(msg.uid), ['\\Seen'], { uid: true });
								}
								
								// Limitar tamanho do cache
								if (processedMessages.size > 1000) {
									const oldMessageIds = Array.from(processedMessages).slice(0, 500);
									oldMessageIds.forEach(messageId => processedMessages.delete(messageId));
								}
							}
						}
					} catch (folderError) {
						// eslint-disable-next-line no-console
						console.warn(`[Yahoo Mail Trigger] Erro ao verificar pasta ${folder}:`, folderError);
						// Continua para próxima pasta
					}
				}
				
				// Marcar que primeira execução terminou
				if (isFirstRun) {
					isFirstRun = false;
					// eslint-disable-next-line no-console
					console.log('[Yahoo Mail Trigger] ✅ Baseline estabelecida. Agora monitorando apenas NOVOS emails...');
				}
				
			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('[Yahoo Mail Trigger] Erro ao verificar emails:', error);
			}
		};

		const connect = async (): Promise<void> => {
			try {
				// Proteção contra rate limiting
				const now = Date.now();
				const timeSinceLastAttempt = now - lastConnectionAttempt;
				const minInterval = Math.min(30000 + (connectionAttempts * 10000), 300000); // 30s a 5min
				
				if (timeSinceLastAttempt < minInterval) {
					const waitTime = minInterval - timeSinceLastAttempt;
					// eslint-disable-next-line no-console
					console.log(`[Yahoo Mail Trigger] ⏳ Rate limit protection: aguardando ${Math.round(waitTime/1000)}s antes de conectar`);
					await new Promise(resolve => setTimeout(resolve, waitTime));
				}
				
				if (isConnected && client) {
					await client.logout();
				}

				connectionAttempts++;
				lastConnectionAttempt = Date.now();
				
				// eslint-disable-next-line no-console
				console.log(`[Yahoo Mail Trigger] 🔌 Tentativa de conexão #${connectionAttempts}`);

				client = await connectImap(config);
				isConnected = true;
				currentBackoff = initialBackoff;
				connectionAttempts = 0; // Reset em caso de sucesso
				
				// eslint-disable-next-line no-console
				console.log('[Yahoo Mail Trigger] ✅ Conectado ao Yahoo Mail IMAP');

				// Verificação inicial: estabelecer baseline por UID (não dispara eventos)
				// eslint-disable-next-line no-console
				console.log('[Yahoo Mail Trigger] 🔍 Estabelecendo baseline por UID (não disparará para emails existentes)');
				if (baselineUidNextByFolder.size === 0) {
					await initializeBaseline();
				}

				// Setup polling interval (fallback + verificação periódica)
				pingInterval = setInterval(async () => {
					// Verificação rigorosa antes de cada execução
					if (!isConnected || !client) {
						// eslint-disable-next-line no-console
						console.log('[Yahoo Mail Trigger] ⏹️ Polling cancelado - trigger parado');
						return;
					}
					
					try {
						await checkForNewEmails();
						
						// Verificar novamente se ainda conectado após checkForNewEmails
						if (!isConnected || !client) return;
						
						// Manter conexão viva (com cuidado para rate limit)
						try {
							await client.idle();
						} catch (idleError) {
							// eslint-disable-next-line no-console
							console.warn('[Yahoo Mail Trigger] Erro no IDLE, reconectando...', idleError);
							if (isConnected) { // Só reconectar se ainda ativo
								scheduleReconnect();
							}
						}
					} catch (error) {
						if (isConnected) { // Só logar se ainda ativo
							// eslint-disable-next-line no-console
							console.error('[Yahoo Mail Trigger] Erro no polling:', error);
						}
					}
				}, Math.max(idlePingInterval, 10000)); // Usar configuração do usuário (10s)

				// Escutar eventos do IMAP (caso IDLE funcione)
				client.on('exists', async () => {
					// Verificar se ainda ativo antes de processar evento
					if (!isConnected || !client) {
						// eslint-disable-next-line no-console
						console.log('[Yahoo Mail Trigger] ⏹️ Evento EXISTS ignorado - trigger parado');
						return;
					}
					
					// eslint-disable-next-line no-console
					console.log('[Yahoo Mail Trigger] 📬 Evento EXISTS recebido');
					await checkForNewEmails();
				});

				client.on('close', () => {
					// eslint-disable-next-line no-console
					console.log('[Yahoo Mail Trigger] Conexão fechada');
					isConnected = false;
					clearInterval(pingInterval);
					scheduleReconnect();
				});

				client.on('error', (error: Error) => {
					// eslint-disable-next-line no-console
					console.error('[Yahoo Mail Trigger] Erro na conexão IMAP:', error);
					isConnected = false;
					clearInterval(pingInterval);
					scheduleReconnect();
				});

			} catch (error) {
				isConnected = false;
				
				// Detectar erro de rate limit especificamente
				const errorMessage = (error as Error).message.toLowerCase();
				const isRateLimit = errorMessage.includes('rate limit') || 
				                   errorMessage.includes('limit hit') ||
				                   errorMessage.includes('too many') ||
				                   errorMessage.includes('authenticate');
				
				if (isRateLimit) {
					// eslint-disable-next-line no-console
					console.error('[Yahoo Mail Trigger] 🚫 RATE LIMIT detectado! Aumentando intervalo de reconexão...');
					currentBackoff = Math.min(currentBackoff * 3, 600000); // Até 10 minutos para rate limit
				} else {
					// eslint-disable-next-line no-console
					console.error('[Yahoo Mail Trigger] Erro ao conectar:', error);
					currentBackoff = Math.min(currentBackoff * 2, 60000); // Até 1 minuto para outros erros
				}
				
				scheduleReconnect();
			}
		};

		const scheduleReconnect = (): void => {
			// Não reagendar se trigger foi parado
			if (!isConnected) {
				// eslint-disable-next-line no-console
				console.log('[Yahoo Mail Trigger] ⏹️ Reconnect cancelado - trigger parado');
				return;
			}
			
			if (reconnectTimeout) {
				clearTimeout(reconnectTimeout);
			}

			// eslint-disable-next-line no-console
			console.log(`[Yahoo Mail Trigger] ⏰ Reagendando conexão em ${Math.round(currentBackoff/1000)}s (tentativa #${connectionAttempts})`);

			reconnectTimeout = setTimeout(() => {
				// Verificar novamente se ainda deve reconectar
				if (!isConnected) {
					// eslint-disable-next-line no-console
					console.log('[Yahoo Mail Trigger] ⏹️ Reconnect cancelado no timeout - trigger parado');
					return;
				}
				
				connect().catch((connectError) => {
					// Detectar rate limit novamente
					const errorMessage = (connectError as Error).message.toLowerCase();
					const isRateLimit = errorMessage.includes('rate limit') || 
					                   errorMessage.includes('limit hit');
					
					if (isRateLimit) {
						// Rate limit: backoff muito mais agressivo
						currentBackoff = Math.min(currentBackoff * 4, 1800000); // Até 30 minutos
						// eslint-disable-next-line no-console
						console.error(`[Yahoo Mail Trigger] 🚫 Rate limit persistente. Próxima tentativa em ${Math.round(currentBackoff/60000)} minutos`);
					} else {
						// Outros erros: backoff normal
						currentBackoff = Math.min(currentBackoff * 2, 300000); // Até 5 minutos
					}
					
					// Só reagendar se ainda ativo
					if (isConnected) {
						scheduleReconnect();
					}
				});
			}, currentBackoff);
		};

		// Delay inicial para evitar rate limit (especialmente em desenvolvimento)
		// eslint-disable-next-line no-console
		console.log('[Yahoo Mail Trigger] ⏳ Aguardando 5 segundos antes da primeira conexão...');
		await new Promise(resolve => setTimeout(resolve, 5000));
		
		// Conectar inicialmente
		await connect();

		// Cleanup function - CRÍTICO para parar processo
		const closeFunction = async (): Promise<void> => {
			// eslint-disable-next-line no-console
			console.log('[Yahoo Mail Trigger] 🛑 PARANDO TRIGGER - Limpando recursos...');
			
			// Marcar como desconectado PRIMEIRO (para parar todos os loops)
			isConnected = false;
			
			// Limpar todos os intervalos e timeouts
			if (pingInterval) {
				clearInterval(pingInterval);
				pingInterval = null;
				// eslint-disable-next-line no-console
				console.log('[Yahoo Mail Trigger] ✅ Polling interval parado');
			}
			
			if (reconnectTimeout) {
				clearTimeout(reconnectTimeout);
				reconnectTimeout = null;
				// eslint-disable-next-line no-console
				console.log('[Yahoo Mail Trigger] ✅ Reconnect timeout cancelado');
			}
			
			// Fechar conexão IMAP
			if (client) {
				try {
					// eslint-disable-next-line no-console
					console.log('[Yahoo Mail Trigger] 🔌 Fechando conexão IMAP...');
					await client.logout();
					// eslint-disable-next-line no-console
					console.log('[Yahoo Mail Trigger] ✅ Conexão IMAP fechada');
				} catch (error) {
					// eslint-disable-next-line no-console
					console.warn('[Yahoo Mail Trigger] ⚠️ Erro ao fechar IMAP (normal):', error);
				}
				client = null as any;
			}
			
			// Limpar cache
			processedMessages.clear();
			
			// eslint-disable-next-line no-console
			console.log('[Yahoo Mail Trigger] 🏁 TRIGGER COMPLETAMENTE PARADO');
		};

		return {
			closeFunction,
		};
	}
}
