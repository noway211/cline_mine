# DDONEAPI 接入与插件重命名变更说明

## 变更概览

本次改动主要包含两部分：

1. 将 VS Code 插件输出名称从 Cline 改为 `cline_mine`
2. 新增 `DDONEAPI` 作为插件内置 API Provider

已完成 `npm run protos` 和 `npm run compile` 验证，当前编译通过。

---

## 一、插件名称变更

### 修改文件

- [apps/vscode/package.json](apps/vscode/package.json)
- [apps/vscode/package-lock.json](apps/vscode/package-lock.json)

### 修改内容

| 字段 | 修改前 | 修改后 |
|---|---|---|
| `name` | `claude-dev` | `cline_my` |
| `displayName` | `Cline` | `cline_mine` |
| `description` | `Autonomous coding agent...` | `Personalized autonomous coding agent...` |

### 影响

- 构建出的 VSIX 包名会基于 `cline_my` 生成
- VS Code 扩展面板中显示名称为 `cline_mine`

---

## 二、新增 DDONEAPI Provider

### Provider 基本信息

| 项 | 值 |
|---|---|
| Provider ID | `ddoneapi` |
| 展示名称 | `DDONEAPI` |
| API 协议 | Anthropic Messages API 兼容 |
| 默认 Base URL | `https://oneapi-comate.baidu-int.com` |
| 默认模型 | `gpt-5.5` |
| Prompt Cache | 当前默认关闭 |
| 默认上下文窗口 | `200_000` |
| 默认 maxTokens | `8192` |

---

## 三、后端接入改动

### 1. Provider 类型与默认模型

修改文件：

- [apps/vscode/src/shared/api.ts](apps/vscode/src/shared/api.ts)

新增内容：

- `ApiProvider` union type 增加 `"ddoneapi"`
- 新增 `ddoneapiDefaultModelId`
- 新增 `ddoneapiDefaultModelInfo`

默认模型配置：

```ts
export const ddoneapiDefaultModelId = "gpt-5.5"
export const ddoneapiDefaultModelInfo: ModelInfo = {
	maxTokens: 8192,
	contextWindow: 200_000,
	supportsImages: true,
	supportsPromptCache: false,
	inputPrice: 3.0,
	outputPrice: 15.0,
	description: "Default DDONEAPI model. Anthropic-compatible API.",
}
```

---

### 2. 新增 API Handler

新增文件：

- [apps/vscode/src/core/api/providers/ddoneapi.ts](apps/vscode/src/core/api/providers/ddoneapi.ts)

实现内容：

- 新增 `DdoneapiHandler`
- 实现 `ApiHandler` 接口
- 使用 `@anthropic-ai/sdk` 调用 Anthropic-compatible Messages API
- 使用 [apps/vscode/src/shared/net.ts](apps/vscode/src/shared/net.ts) 中的 proxy-aware `fetch`
- 默认 Base URL：`https://oneapi-comate.baidu-int.com`
- 支持文本输出、usage 回传、tool_use 流式解析

关键逻辑：

```ts
this.client = new Anthropic({
	apiKey: this.options.ddoneapiApiKey,
	baseURL: this.options.ddoneapiBaseUrl || "https://oneapi-comate.baidu-int.com",
	fetch,
})
```

---

### 3. 注册 Handler

修改文件：

- [apps/vscode/src/core/api/index.ts](apps/vscode/src/core/api/index.ts)

新增内容：

- import `DdoneapiHandler`
- 在 `createHandlerForProvider()` 中新增 `case "ddoneapi"`

---

## 四、Proto 与序列化改动

### 修改文件

- [apps/vscode/proto/cline/models.proto](apps/vscode/proto/cline/models.proto)
- [apps/vscode/src/shared/proto-conversions/models/api-configuration-conversion.ts](apps/vscode/src/shared/proto-conversions/models/api-configuration-conversion.ts)

### Proto 新增内容

在 `ApiProvider` enum 中新增：

```proto
DDONEAPI = 42;
```

新增配置字段：

- `ddoneapi_api_key`
- `ddoneapi_base_url`
- `plan_mode_ddoneapi_model_id`
- `plan_mode_ddoneapi_model_info`
- `act_mode_ddoneapi_model_id`
- `act_mode_ddoneapi_model_info`

### 转换层新增内容

新增 provider 双向映射：

```ts
case "ddoneapi":
	return ProtoApiProvider.DDONEAPI
```

```ts
case ProtoApiProvider.DDONEAPI:
	return "ddoneapi"
```

同时补充了 `ApiConfiguration` 到 Proto、Proto 到 `ApiConfiguration` 的字段序列化/反序列化。

---

## 五、存储与 Provider Key 改动

### 修改文件

- [apps/vscode/src/shared/storage/state-keys.ts](apps/vscode/src/shared/storage/state-keys.ts)
- [apps/vscode/src/shared/storage/provider-keys.ts](apps/vscode/src/shared/storage/provider-keys.ts)

### 新增存储字段

新增全局配置：

- `ddoneapiBaseUrl`

新增 Plan/Act 模式字段：

- `planModeDdoneapiModelId`
- `planModeDdoneapiModelInfo`
- `actModeDdoneapiModelId`
- `actModeDdoneapiModelInfo`

新增 Secret：

- `ddoneapiApiKey`

### Provider Key 映射

新增映射：

```ts
ddoneapi: "DdoneapiModelId"
ddoneapi: "ddoneapiApiKey"
ddoneapi: ddoneapiDefaultModelId
```

---

## 六、设置页 UI 改动

### 新增文件

- [apps/vscode/webview-ui/src/components/settings/providers/DDOneAPIProvider.tsx](apps/vscode/webview-ui/src/components/settings/providers/DDOneAPIProvider.tsx)

### 修改文件

- [apps/vscode/webview-ui/src/components/settings/ApiOptions.tsx](apps/vscode/webview-ui/src/components/settings/ApiOptions.tsx)
- [apps/vscode/webview-ui/src/components/settings/utils/providerUtils.ts](apps/vscode/webview-ui/src/components/settings/utils/providerUtils.ts)
- [apps/vscode/webview-ui/src/utils/validate.ts](apps/vscode/webview-ui/src/utils/validate.ts)
- [apps/vscode/src/shared/providers/providers.json](apps/vscode/src/shared/providers/providers.json)

### UI 功能

设置页新增 `DDONEAPI` provider 后，支持配置：

1. API Key
2. Base URL
3. Model ID

默认 Base URL：

```text
https://oneapi-comate.baidu-int.com
```

---

## 七、Provider 下拉列表

修改文件：

- [apps/vscode/src/shared/providers/providers.json](apps/vscode/src/shared/providers/providers.json)

新增：

```json
{
	"value": "ddoneapi",
	"label": "DDONEAPI"
}
```

---

## 八、验证结果

已执行：

```bash
cd apps/vscode
npm run protos
npm run compile
```

结果：

- Proto TypeScript 生成成功
- TypeScript 类型检查通过
- Biome lint 通过
- Proto lint 通过
- esbuild 构建通过

---

## 九、当前涉及文件清单

### 新增文件

- [apps/vscode/src/core/api/providers/ddoneapi.ts](apps/vscode/src/core/api/providers/ddoneapi.ts)
- [apps/vscode/webview-ui/src/components/settings/providers/DDOneAPIProvider.tsx](apps/vscode/webview-ui/src/components/settings/providers/DDOneAPIProvider.tsx)

### 修改文件

- [apps/vscode/package.json](apps/vscode/package.json)
- [apps/vscode/package-lock.json](apps/vscode/package-lock.json)
- [apps/vscode/proto/cline/models.proto](apps/vscode/proto/cline/models.proto)
- [apps/vscode/src/core/api/index.ts](apps/vscode/src/core/api/index.ts)
- [apps/vscode/src/shared/api.ts](apps/vscode/src/shared/api.ts)
- [apps/vscode/src/shared/proto-conversions/models/api-configuration-conversion.ts](apps/vscode/src/shared/proto-conversions/models/api-configuration-conversion.ts)
- [apps/vscode/src/shared/providers/providers.json](apps/vscode/src/shared/providers/providers.json)
- [apps/vscode/src/shared/storage/provider-keys.ts](apps/vscode/src/shared/storage/provider-keys.ts)
- [apps/vscode/src/shared/storage/state-keys.ts](apps/vscode/src/shared/storage/state-keys.ts)
- [apps/vscode/webview-ui/src/components/settings/ApiOptions.tsx](apps/vscode/webview-ui/src/components/settings/ApiOptions.tsx)
- [apps/vscode/webview-ui/src/components/settings/utils/providerUtils.ts](apps/vscode/webview-ui/src/components/settings/utils/providerUtils.ts)
- [apps/vscode/webview-ui/src/utils/validate.ts](apps/vscode/webview-ui/src/utils/validate.ts)

---

## 十、后续建议

1. 如 DDONEAPI 有正式模型列表，可补充多个模型 ID 或接入动态模型拉取。
2. 如 DDONEAPI 支持 prompt cache，可将 `supportsPromptCache` 调整为 `true` 并验证缓存字段兼容性。
3. 如价格不同，应更新 `inputPrice` / `outputPrice`，避免 UI 成本展示不准确。
