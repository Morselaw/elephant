#!/usr/bin/env node
import { resolve } from "node:path";
import { ElephantEngine } from "@supremebrain/elephant-core";
import { startElephantMcpStdio } from "./index.js";

const dirFlagIdx = process.argv.indexOf("--dir");
const vaultDir =
  dirFlagIdx !== -1 && process.argv[dirFlagIdx + 1]
    ? resolve(process.argv[dirFlagIdx + 1]!)
    : resolve(process.cwd(), "elephant-vault");

const engine = new ElephantEngine({ vaultDir });
engine.initSpace("personal", "personal");

await startElephantMcpStdio(engine);
