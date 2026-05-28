import { Anthropic } from "@anthropic-ai/sdk"
import type {
	MessageCreateParamsStreaming as AnthropicMessageCreateParamsStreaming,
	Tool as AnthropicTool,
} from "@anthropic-ai/sdk/resources/messages/messages"
import { Stream as AnthropicStream } from "@anthropic-ai/sdk/streaming"
import { ModelInfo, ddoneapiDefaultModelId, ddoneapiDefaultModelInfo } from "@shared/api"
import { buildExternalBasicHeaders } from "@/services/EnvUtils"
import { ClineStorageMessage } from "@/shared/messages/content"
import { fetch } from "@/shared/net"
import { ApiHandler, CommonApiHandlerOptions } from "../index"
import { withRetry } from "../retry"
import { sanitizeAnthropicMessages } from "../transform/anthropic-format"
import { ApiStream } from "../transform/stream"

interface DdoneapiHandlerOptions extends CommonApiHandlerOptions {
	ddoneapiBaseUrl?: string
	ddoneapiApiKey?: string
	ddoneapiHeaders?: Record<string, string>
	ddoneapiModelId?: string
	ddoneapiModelInfo?: ModelInfo
}

const getDdoneapiHeaders = (headers: Record<string, string> | undefined): Record<string, string> => {
	if (headers?.comate_custom_header !== undefined) {
		return headers
	}
	return {
		comate_custom_header: JSON.stringify(headers ?? {}),
	}
}

export class DdoneapiHandler implements ApiHandler {
	private options: DdoneapiHandlerOptions
	private client: Anthropic | undefined

	constructor(options: DdoneapiHandlerOptions) {
		this.options = options
	}

	private ensureClient(): Anthropic {
		if (!this.client) {
			if (!this.options.ddoneapiApiKey) {
				throw new Error("DDONEAPI API key is required")
			}
			try {
				this.client = new Anthropic({
					apiKey: this.options.ddoneapiApiKey,
					baseURL: this.options.ddoneapiBaseUrl || "https://oneapi-comate.baidu-int.com",
					defaultHeaders: {
						...buildExternalBasicHeaders(),
						...getDdoneapiHeaders(this.options.ddoneapiHeaders),
					},
					fetch,
				})
			} catch (error) {
				throw new Error(`Error creating DDONEAPI client: ${error.message}`)
			}
		}
		return this.client
	}

	@withRetry()
	async *createMessage(systemPrompt: string, messages: ClineStorageMessage[], tools?: AnthropicTool[]): ApiStream {
		const client = this.ensureClient()
		const model = this.getModel()

		const nativeToolsOn = tools?.length && tools?.length > 0

		let stream: AnthropicStream<Anthropic.RawMessageStreamEvent>

		if (model.info.supportsPromptCache) {
			const requestBody: AnthropicMessageCreateParamsStreaming & Record<string, unknown> = {
				model: model.id,
				max_tokens: model.info.maxTokens || 8192,
				temperature: 0,
				system: [
					{
						text: systemPrompt,
						type: "text",
						cache_control: { type: "ephemeral" },
					},
				],
				messages: sanitizeAnthropicMessages(messages, true),
				stream: true,
				tools: nativeToolsOn ? tools : undefined,
				tool_choice: nativeToolsOn ? { type: "auto" } : undefined,
			}
			stream = await client.messages.create(requestBody)
		} else {
			const requestBody: AnthropicMessageCreateParamsStreaming = {
				model: model.id,
				max_tokens: model.info.maxTokens || 8192,
				temperature: 0,
				system: [{ text: systemPrompt, type: "text" }],
				messages: sanitizeAnthropicMessages(messages, false),
				tools: nativeToolsOn ? tools : undefined,
				tool_choice: nativeToolsOn ? { type: "auto" } : undefined,
				stream: true,
			}
			stream = await client.messages.create(requestBody)
		}

		const lastStartedToolCall = { id: "", name: "", arguments: "" }

		for await (const chunk of stream) {
			switch (chunk?.type) {
				case "message_start": {
					const usage = chunk.message.usage
					yield {
						type: "usage",
						inputTokens: usage.input_tokens || 0,
						outputTokens: usage.output_tokens || 0,
						cacheWriteTokens: usage.cache_creation_input_tokens || undefined,
						cacheReadTokens: usage.cache_read_input_tokens || undefined,
					}
					break
				}
				case "message_delta":
					yield {
						type: "usage",
						inputTokens: 0,
						outputTokens: chunk.usage.output_tokens || 0,
					}
					break
				case "message_stop":
					break
				case "content_block_start":
					switch (chunk.content_block.type) {
						case "text":
							if (chunk.index > 0) {
								yield { type: "text", text: "\n" }
							}
							yield { type: "text", text: chunk.content_block.text }
							break
						case "tool_use":
							if (chunk.content_block.id && chunk.content_block.name) {
								lastStartedToolCall.id = chunk.content_block.id
								lastStartedToolCall.name = chunk.content_block.name
								lastStartedToolCall.arguments = ""
							}
							break
					}
					break
				case "content_block_delta":
					switch (chunk.delta.type) {
						case "text_delta":
							yield { type: "text", text: chunk.delta.text }
							break
						case "input_json_delta":
							if (lastStartedToolCall.id && lastStartedToolCall.name && chunk.delta.partial_json) {
								yield {
									type: "tool_calls",
									tool_call: {
										...lastStartedToolCall,
										function: {
											...lastStartedToolCall,
											id: lastStartedToolCall.id,
											name: lastStartedToolCall.name,
											arguments: chunk.delta.partial_json,
										},
									},
								}
							}
							break
					}
					break
				case "content_block_stop":
					lastStartedToolCall.id = ""
					lastStartedToolCall.name = ""
					lastStartedToolCall.arguments = ""
					break
			}
		}
	}

	getModel(): { id: string; info: ModelInfo } {
		const modelId = this.options.ddoneapiModelId
		const modelInfo = this.options.ddoneapiModelInfo
		if (modelId && modelInfo) {
			return { id: modelId, info: modelInfo }
		}
		return { id: ddoneapiDefaultModelId, info: ddoneapiDefaultModelInfo }
	}
}