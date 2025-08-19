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
} from 'n8n-workflow';

import { ImapFlow } from 'imapflow';
import { createImapConfig, connectImap, fetchMessages } from '../utils/imap';
import type { SearchOptions } from '../utils/imap';

export class YahooMailTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yahoo Mail Trigger',
		name: 'yahooMailTrigger',
		icon: 'file:yahoo.svg',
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
				displayName: 'Mailbox',
				name: 'mailbox',
				type: 'string',
				default: 'INBOX',
				required: true,
				description: 'Nome da caixa de email para monitorar',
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
						displayName: 'Intervalo do Ping (seg)',
						name: 'idlePingInterval',
						type: 'number',
						default: 300,
						description: 'Intervalo para manter conexão IDLE viva',
						typeOptions: {
							minValue: 30,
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
	};

	async trigger(
		// eslint-disable-next-line no-unused-vars
		this: ITriggerFunctions,
	): Promise<ITriggerResponse> {
		const credentials = await this.getCredentials('yahooAppPasswordApi');
		const mailbox = this.getNodeParameter('mailbox') as string;
		const filters = this.getNodeParameter('filters', {}) as IDataObject;
		const behavior = this.getNodeParameter('behavior', {}) as IDataObject;

		const searchOptions: SearchOptions = {
			unread: filters.unread as boolean ?? true,
			since: filters.since ? new Date(filters.since as string) : undefined,
			search: filters.search as string,
			hasAttachment: filters.hasAttachment as boolean,
		};

		const markAsSeen = behavior.markAsSeen as boolean ?? false;
		const idlePingInterval = (behavior.idlePingInterval as number ?? 300) * 1000;
		const initialBackoff = behavior.reconnectBackoff as number ?? 1000;

		let client: ImapFlow;
		let isConnected = false;
		let reconnectTimeout: any;
		let pingInterval: any;
		let currentBackoff = initialBackoff;

		const config = createImapConfig(credentials);

		const connect = async (): Promise<void> => {
			try {
				if (isConnected && client) {
					await client.logout();
				}

				client = await connectImap(config);
				isConnected = true;
				currentBackoff = initialBackoff; // Reset backoff on successful connection

				await client.mailboxOpen(mailbox);

				// Setup IDLE com ping interval
				pingInterval = setInterval(() => {
					if (isConnected) {
						client.idle().catch(() => {
							// Ignore ping errors, reconnection will handle it
						});
					}
				}, idlePingInterval);

				// Escutar eventos do IMAP
				client.on('exists', async (_data: any) => {
					try {
						if (!isConnected) return;

						// Buscar novos emails
						const messages = await fetchMessages(client, mailbox, searchOptions, true);
						
						for (const message of messages) {
							// Emitir evento para o n8n
							const executionData: INodeExecutionData = {
								json: message as IDataObject,
							};

							this.emit([[executionData]]);

							// Marcar como lido se solicitado
							if (markAsSeen) {
								await client.messageFlagsAdd(String(message.uid), ['\\Seen'], { uid: true });
							}
						}
					} catch (error) {
						// eslint-disable-next-line no-console
						console.error('Erro ao processar novos emails:', error);
					}
				});

				client.on('close', () => {
					isConnected = false;
					clearInterval(pingInterval);
					scheduleReconnect();
				});

				client.on('error', (error: Error) => {
					// eslint-disable-next-line no-console
					console.error('Erro na conexão IMAP:', error);
					isConnected = false;
					clearInterval(pingInterval);
					scheduleReconnect();
				});

				// Entrar em modo IDLE
				await client.idle();

			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('Erro ao conectar:', error);
				isConnected = false;
				scheduleReconnect();
			}
		};

		const scheduleReconnect = (): void => {
			if (reconnectTimeout) {
				clearTimeout(reconnectTimeout);
			}

			reconnectTimeout = setTimeout(() => {
				connect().catch(() => {
					// Aumentar backoff exponencialmente (max 60 segundos)
					currentBackoff = Math.min(currentBackoff * 2, 60000);
					scheduleReconnect();
				});
			}, currentBackoff);
		};

		// Conectar inicialmente
		await connect();

		// Cleanup function
		const closeFunction = async (): Promise<void> => {
			isConnected = false;
			
			if (reconnectTimeout) {
				clearTimeout(reconnectTimeout);
			}
			
			if (pingInterval) {
				clearInterval(pingInterval);
			}
			
			if (client) {
				try {
					await client.logout();
				} catch (error) {
					// Ignore logout errors
				}
			}
		};

		return {
			closeFunction,
		};
	}
}
