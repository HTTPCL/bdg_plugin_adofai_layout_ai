const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

function run(command, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("ADOFAI Layout AI 命令执行超时。"));
    }, timeoutMs);
    child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`无法启动本机命令 ${command}: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(stderr.trim() || stdout.trim() || `CLI 退出码 ${code}`));
      resolve({ stdout, stderr });
    });
  });
}

module.exports = function activate(ctx) {
  ctx.registerHandler("export-chart", async (payload) => {
    let tempDir;
    try {
      if (!payload || typeof payload.command !== "string" || !payload.command.trim()) {
        throw new Error("未设置有效的本机 CLI 命令。");
      }
      if (payload.commandArgs !== undefined && (!Array.isArray(payload.commandArgs) || payload.commandArgs.some((arg) => typeof arg !== "string"))) {
        throw new Error("CLI 参数必须是字符串数组。");
      }
      if (!payload.request || payload.request.schema_version !== 1) {
        throw new Error("导出请求版本无效。");
      }
      if (typeof payload.outputPath !== "string" || !path.isAbsolute(payload.outputPath)) {
        throw new Error("目标文件路径必须是绝对路径。");
      }
      const outputPath = path.resolve(payload.outputPath);
      try {
        await fs.access(outputPath);
        throw new Error("目标文件已存在；请另选文件名，避免意外覆盖。");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "bdg-adofai-export-"));
      const requestPath = path.join(tempDir, "request.json");
      const tempOutput = path.join(tempDir, "chart.adofai");
      await fs.writeFile(requestPath, JSON.stringify(payload.request), { encoding: "utf8", flag: "wx" });
      await run(payload.command, [...(payload.commandArgs || []), "bdg-export", "--request", requestPath, "--out", tempOutput], 120000);
      const chart = await fs.readFile(tempOutput);
      const reportText = await fs.readFile(tempOutput + ".report.json", "utf8");
      const report = JSON.parse(reportText);
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, chart, { flag: "wx" });
      return { ok: true, report };
    } catch (error) {
      return { ok: false, error: error && error.message ? error.message : String(error) };
    } finally {
      if (tempDir) await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  });
  ctx.onDispose(() => ctx.log("BDG exporter disposed"));
};
