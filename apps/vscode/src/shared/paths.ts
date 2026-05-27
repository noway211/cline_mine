import * as os from "os"
import * as path from "path"

export function getClineHomePath(): string {
	return process.env.CLINE_MINE_DIR || path.join(os.homedir(), ".cline-mine")
}
