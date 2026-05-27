import { ddoneapiDefaultHeaders, ddoneapiDefaultModelInfo } from "@shared/api"
import { Mode } from "@shared/storage/types"
import { useExtensionState } from "@/context/ExtensionStateContext"
import { ApiKeyField } from "../common/ApiKeyField"
import { BaseUrlField } from "../common/BaseUrlField"
import { CustomHeadersField } from "../common/CustomHeadersField"
import { DebouncedTextField } from "../common/DebouncedTextField"
import { ModelInfoView } from "../common/ModelInfoView"
import { getModeSpecificFields, normalizeApiConfiguration } from "../utils/providerUtils"
import { useApiConfigurationHandlers } from "../utils/useApiConfigurationHandlers"

interface DDOneAPIProviderProps {
	showModelOptions: boolean
	isPopup?: boolean
	currentMode: Mode
}

export const DDOneAPIProvider = ({ showModelOptions, isPopup, currentMode }: DDOneAPIProviderProps) => {
	const { apiConfiguration } = useExtensionState()
	const { handleFieldChange, handleModeFieldChange } = useApiConfigurationHandlers()

	const { ddoneapiModelId } = getModeSpecificFields(apiConfiguration, currentMode)
	const { selectedModelId, selectedModelInfo } = normalizeApiConfiguration(apiConfiguration, currentMode)
	const ddoneapiHeaders =
		apiConfiguration?.ddoneapiHeaders && Object.keys(apiConfiguration.ddoneapiHeaders).length > 0
			? apiConfiguration.ddoneapiHeaders
			: ddoneapiDefaultHeaders

	return (
		<div>
			<ApiKeyField
				initialValue={apiConfiguration?.ddoneapiApiKey || ""}
				onChange={(value) => handleFieldChange("ddoneapiApiKey", value)}
				providerName="DDONEAPI"
			/>
			<BaseUrlField
				initialValue={apiConfiguration?.ddoneapiBaseUrl || "https://oneapi-comate.baidu-int.com"}
				label="Use custom base URL"
				onChange={(value) => handleFieldChange("ddoneapiBaseUrl", value)}
				placeholder="Default: https://oneapi-comate.baidu-int.com"
			/>
			<DebouncedTextField
				initialValue={ddoneapiModelId || ""}
				onChange={(value) =>
					handleModeFieldChange({ plan: "planModeDdoneapiModelId", act: "actModeDdoneapiModelId" }, value, currentMode)
				}
				placeholder="Enter Model ID..."
				style={{ width: "100%" }}>
				<span style={{ fontWeight: 500 }}>Model ID</span>
			</DebouncedTextField>

			<CustomHeadersField headers={ddoneapiHeaders} onChange={(headers) => handleFieldChange("ddoneapiHeaders", headers)} />

			{showModelOptions && (
				<ModelInfoView
					isPopup={isPopup}
					modelInfo={selectedModelInfo || ddoneapiDefaultModelInfo}
					selectedModelId={selectedModelId || ddoneapiModelId || ""}
				/>
			)}
		</div>
	)
}
