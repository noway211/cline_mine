import { TooltipContent, TooltipTrigger } from "@radix-ui/react-tooltip"
import { VSCodeButton } from "@vscode/webview-ui-toolkit/react"
import { Tooltip } from "@/components/ui/tooltip"
import { DebouncedTextField } from "./DebouncedTextField"

interface CustomHeadersFieldProps {
	headers: Record<string, string> | undefined
	onChange: (headers: Record<string, string>) => void
	disabled?: boolean
	lockTooltip?: string
}

export const CustomHeadersField = ({ headers, onChange, disabled = false, lockTooltip }: CustomHeadersFieldProps) => {
	const headerEntries = Object.entries(headers ?? {})

	return (
		<div style={{ marginBottom: 10 }}>
			<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
				<Tooltip>
					<TooltipTrigger>
						<div className="flex items-center gap-2">
							<span style={{ fontWeight: 500 }}>Custom Headers</span>
							{disabled && <i className="codicon codicon-lock text-description text-sm" />}
						</div>
					</TooltipTrigger>
					<TooltipContent hidden={!disabled || !lockTooltip}>{lockTooltip}</TooltipContent>
				</Tooltip>
				<VSCodeButton
					disabled={disabled}
					onClick={() => {
						const currentHeaders = { ...(headers ?? {}) }
						const headerCount = Object.keys(currentHeaders).length
						currentHeaders[`header${headerCount + 1}`] = ""
						onChange(currentHeaders)
					}}>
					Add Header
				</VSCodeButton>
			</div>

			<div>
				{headerEntries.map(([key, value]) => (
					<div key={key} style={{ display: "flex", gap: 5, marginTop: 5 }}>
						<DebouncedTextField
							disabled={disabled}
							initialValue={key}
							onChange={(newValue) => {
								const currentHeaders = headers ?? {}
								if (newValue && newValue !== key) {
									const { [key]: _, ...rest } = currentHeaders
									onChange({
										...rest,
										[newValue]: value,
									})
								}
							}}
							placeholder="Header name"
							style={{ width: "40%" }}
						/>
						<DebouncedTextField
							disabled={disabled}
							initialValue={value}
							onChange={(newValue) => {
								onChange({
									...(headers ?? {}),
									[key]: newValue,
								})
							}}
							placeholder="Header value"
							style={{ width: "40%" }}
						/>
						<VSCodeButton
							appearance="secondary"
							disabled={disabled}
							onClick={() => {
								const { [key]: _, ...rest } = headers ?? {}
								onChange(rest)
							}}>
							Remove
						</VSCodeButton>
					</div>
				))}
			</div>
		</div>
	)
}
