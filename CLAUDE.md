# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@.clinerules/general.md
@.clinerules/network.md
@.clinerules/storage.md

## Common Commands

All commands run from `apps/vscode/` (the VS Code extension). The root is a monorepo containing the extension, SDK, docs, and evals.

```bash
cd apps/vscode                      # Everything runs from here

# Setup
npm run install:all                 # Install all dependencies (extension + webview)
npm run protos                      # Generate protobuf TypeScript code (required before first build)

# Build & Dev
npm run compile                     # Build extension (NOT `npm run build`)
npm run watch                       # Watch mode (extension + webview)
F5                                  # Launch extension in debug VS Code window

# Testing
npm run test:unit                   # Run unit tests
UPDATE_SNAPSHOTS=true npm run test:unit  # Regenerate test snapshots (after prompt/tool changes)
npm run test                        # Run full test suite

# Formatting (Biome)
npm run format:fix                  # Format all code before committing
```

SDK commands run from `sdk/`:
```bash
cd sdk
bun run build                       # Build all SDK packages
```

## Architecture

This is the **Cline** VS Code extension — an AI coding agent in your IDE. Monorepo with four areas:

| Area | Path | Purpose |
|------|------|---------|
| Extension | `apps/vscode/` | VS Code extension (TypeScript). `src/extension.ts` → `WebviewProvider` → `Controller` → `Task` |
| Webview UI | `apps/vscode/webview-ui/` | React/Vite frontend. State via `ExtensionStateContext`, synced through VS Code message passing |
| SDK | `sdk/` | `@cline/sdk` packages — agent runtime, LLM providers, plugins. Built with Bun |
| Evals | `evals/` | E2E and smoke tests |

### Extension Data Flow

```
extension.ts → WebviewProvider → Controller (single source of truth) → Task (agent loop)
                    ↕ postMessage                          ↕
              webview-ui (React)                   StateManager → ~/.cline/data/
```

### Key Subsystems

- **Proto/gRPC**: Communication between extension and webview via protobuf over VS Code message passing. Schemas in `proto/cline/`. Run `npm run protos` after changes.
- **Storage**: File-backed JSON in `~/.cline/data/`. Use `StateManager` (NOT VSCode's `context.globalState`). See `.clinerules/storage.md`.
- **System Prompts**: Modular — `components/` (shared) + `variants/` (model-specific) + `templates/` (`{{PLACEHOLDER}}`). Located in `src/core/prompts/system-prompt/`.
- **API Providers**: Handler per provider in `src/core/api/providers/`. Adding one requires proto conversion mapping updates (3 places) or it silently resets to Anthropic.
- **MCP**: `src/services/mcp/McpHub.ts` manages connections to external MCP servers.

## Key Gotchas

- **Storage**: Never use `context.globalState`/`context.secrets` — use `StateManager.get().getGlobalStateKey()` etc. CLI and JetBrains don't have VSCode ExtensionContext.
- **Network**: Never use global `fetch` in extension code — import from `@/shared/net` for proxy support.
- **Proto conversion**: Missing `convertApiProviderToProto`/`convertProtoToApiProvider` mapping silently resets provider to Anthropic. No error thrown.
- **Global state keys**: Adding only the return value in `state-helpers.ts` without `context.globalState.get()` compiles but always returns `undefined`.
- **Build command**: `npm run compile` not `npm run build`. Check `package.json` scripts.
- **Changelog**: Contributors do NOT create changelog-entry files. Maintainers handle releases.