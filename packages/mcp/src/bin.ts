#!/usr/bin/env node
import { resolve } from "node:path";
import { VaultEngine } from "@supremebrain/vault-core";
import { startVaultMcpStdio } from "./index.js";

const dirFlagIdx = process.argv.indexOf("--dir");
const vaultDir =
  dirFlagIdx !== -1 && process.argv[dirFlagIdx + 1]
    ? resolve(process.argv[dirFlagIdx + 1]!)
    : resolve(process.cwd(), "supremebrain-vault");

const engine = new VaultEngine({ vaultDir });
engine.initSpace("personal", "personal");

await startVaultMcpStdio(engine);
