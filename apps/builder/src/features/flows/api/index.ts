import { pinnedFlowsAPI } from "./pinned"
import { privateFlowsAPI } from "./private"

export const flowsAPI = {
  ...privateFlowsAPI,
  ...pinnedFlowsAPI,
}
