# ADOFAI Layout AI exporter for Beat Data Generator

[中文](#中文) · [English](#english)

## 中文

这是 [Beat Data Generator](https://github.com/BUGJI/beat_data_generator)（BDG）的**独立导出插件**，通过本机安装的 ADOFAI Layout AI 后端，把 BDG 踩点转换为 `.adofai` 谱面。

> 仓库状态：当前暂存于 `HTTPCL` 个人账号，计划转移至 `beat-data-generator` 组织。转移后 GitHub 会自动重定向旧链接。

- 使用 BDG Plugin API v2，注册在「导出 → 插件导出」菜单。
- 只读取非隐藏的普通踩点轨；排除 BPM、Twirl 和多押控制轨。
- 同一拍位（beat 归一化到 `1e-6`）有 N 个普通踩点时，生成 1 个原始方块和 N−1 个顺序伪押方块。
- 伪押方块使用**可见路线转角**，BPM 越高转角越大，封顶 30°；实际时长由行进旋转与 `SetSpeed` 分别计算。
- 原始踩点时间优先；无法在 ADOFAI 速度/旋转范围内表示时直接失败，不静默错时。
- 不修改 BDG 工程，不复制音频，不下载或安装任何代码。

### 安装

1. 在本机安装 ADOFAI Layout AI（Python 3.10+），确认以下命令可用：

   ```powershell
   adofai-layout --help
   ```

   如果从源码安装：

   ```powershell
   python -m pip install -e <ADOFAI-Layout-AI 仓库>
   ```

2. 把本仓库目录复制到 BDG 的插件目录，并在 BDG 中启用。具体目录以 BDG 插件文档为准。
3. 在 BDG 中打开「导出 → 插件导出 → 导出 ADOFAI Layout AI 谱面…」。
4. 如果 `adofai-layout` 不在 PATH，打开插件设置面板，填写可执行文件与可选参数（JSON 字符串数组）。例如可执行文件 `py`，参数 `["-3.12", "-m", "adofai_layout.cli"]`。

### 伪押规则

```text
基础路线转角 = min(30°, 15° + 0.125° × max(0, BPM − 60))
每个新增方块转角 = 基础路线转角 / (N − 1)
```

例如 60 BPM → 15°，100 BPM → 20°，140 BPM → 25°，180 BPM 及以上 → 30°。

路线转角不是决定方块时长的行进旋转角。参考谱面中 `0° → 30° → 60°` 的连续路线转角，对应约 `150°` 的行进旋转和匹配的速度事件；本插件按同样的分离方式生成。下一个真实踩点会反向补偿累计路线转角。

同拍多押是**顺序经过的视觉伪押**，不是游戏引擎中的同时多键判定。

### 限制

- 至少需要两个不同拍位的普通踩点。
- 末尾多押会延长关卡尾部，并在报告中列出。
- 不保证复刻 BDG 原生导出插件的全部 Twirl、多押类型、装饰泳道或轨道分区选项。
- 自动化测试不能替代在 ADOFAI 中实际打开谱面检查砖面和对齐。

### 开发与测试

```powershell
node --test test/plugin.test.js
node --check main.js
node --check renderer.js
```

后端契约：

```powershell
adofai-layout bdg-export --request request.json --out chart.adofai
```

请求由本插件生成，包含 `schema_version: 1`、歌曲名和按 beat 排序的踩点组（`beat`、`time_ms`、`bpm`、`count`）。后端写入 `.adofai` 与同名 `.report.json`，并在发布前重新解析、校验时序。

### 仓库结构

```text
manifest.json     BDG 插件清单（apiVersion 2）
renderer.js       导出菜单、工程快照读取、保存对话框
main.js           本机 CLI 调用、临时目录、超时与输出校验
test/             Node 内置测试
```

### 相关文档

- 算法与流程：[docs/DESIGN.md](docs/DESIGN.md)
- 贡献说明：[CONTRIBUTING.md](CONTRIBUTING.md)
- 设计说明：<https://github.com/HTTPCL/adofai-layout-ai/blob/main/docs/superpowers/specs/2026-12-11-bdg-pseudo-multipress-export-design.md>
- 实现计划：<https://github.com/HTTPCL/adofai-layout-ai/blob/main/docs/superpowers/plans/2026-12-11-bdg-pseudo-multipress-export.md>

## English

Standalone **Plugin API v2** exporter for Beat Data Generator. It reads visible ordinary BDG markers, calls a locally installed ADOFAI Layout AI backend, and writes an `.adofai` chart with sequential pseudo-press tiles.

- Registers under **Export → Plugin Export**.
- Excludes BPM, Twirl and multi-control tracks.
- N markers on the same normalized beat become one original tile and N−1 sequential pseudo-press tiles.
- The pseudo-press angle is a **visible route-heading turn**, capped at 30° and increasing with BPM. Playback rotation and `SetSpeed` are computed separately to preserve original hit times.
- Fails closed instead of silently shifting hits when the interval is outside ADOFAI's representable speed/rotation limits.
- Never edits the BDG project, downloads code, installs dependencies or copies audio.

### Install

1. Install ADOFAI Layout AI locally and confirm `adofai-layout --help` works.
2. Copy this directory into BDG's plugins folder and enable it.
3. Run **Export → Plugin Export → Export ADOFAI Layout AI chart…**.
4. If the CLI is not on PATH, configure the executable and optional JSON-array arguments in the plugin settings panel (for example executable `py`, arguments `["-3.12", "-m", "adofai_layout.cli"]`).

### Limits

- At least two distinct ordinary marker positions are required.
- A trailing multi-press extends the chart tail and is reported.
- This is a sequential visual pseudo-press, not simultaneous game input.
- Automated checks do not replace opening the chart in ADOFAI and checking the brick layout.

## License

MIT. Third-party charts, audio and derived training data are not distributed by this repository.
