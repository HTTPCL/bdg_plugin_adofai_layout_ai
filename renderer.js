/// BDG plugin API v2 types: https://github.com/BUGJI/beat_data_generator/blob/main/plugins/plugin-api.d.ts
window.__bdgPluginRegister(function activate(api) {
  var COMMAND_KEY = "adofaiLayoutCommand";
  var COMMAND_ARGS_KEY = "adofaiLayoutCommandArgs";
  var COMMAND_DEFAULT = "adofai-layout";
  var COMMAND_ARGS_DEFAULT = "";

  function notify(message, type) {
    api.ui.notify({ message: message, type: type || "info", durationMs: 7000 });
  }

  function suffix(type) {
    var value = String(type || "").toLowerCase();
    return value === "bpm" || value === "twirl" || value === "multi" || /:(bpm|twirl|multi)$/.test(value);
  }

  function collectRequest(snapshot) {
    var tracks = {};
    snapshot.tracks.forEach(function (track) {
      tracks[track.id] = track;
    });
    var grouped = {};
    snapshot.markers.forEach(function (marker) {
      var track = tracks[marker.trackId];
      if (!track || track.hidden || suffix(track.type)) return;
      var beat = Math.round(Number(marker.beat) * 1e6) / 1e6;
      var timeMs = Number(marker.timeMs);
      if (!Number.isFinite(beat) || !Number.isFinite(timeMs) || beat < 0 || timeMs < 0) {
        throw new Error("工程中存在无效踩点位置或时间。");
      }
      var key = String(beat);
      if (!grouped[key]) {
        grouped[key] = { beat: beat, time_ms: timeMs, bpm: api.project.bpmAtBeat(beat), count: 0 };
      }
      grouped[key].count += 1;
      if (Math.abs(grouped[key].time_ms - timeMs) > 0.001) {
        throw new Error("同一拍位的 BDG 踩点时间不一致，已停止导出以避免错时。");
      }
    });
    var groups = Object.keys(grouped).map(function (key) { return grouped[key]; });
    groups.sort(function (a, b) { return a.beat - b.beat; });
    if (groups.length < 2) throw new Error("至少需要两个不同拍位的普通踩点。");
    return { schema_version: 1, song: snapshot.name || "", groups: groups };
  }

  var panel = api.ui.registerPanel({
    id: "settings",
    title: { zh: "ADOFAI Layout AI 设置", en: "ADOFAI Layout AI Settings" },
    defaultWidth: 420,
    defaultHeight: 170,
    mount: function (el) {
      el.innerHTML = "";
      el.style.cssText = "box-sizing:border-box;padding:16px;font:14px sans-serif;color:#222;";
      var label = document.createElement("label");
      label.textContent = "本机 CLI 可执行文件（不经 shell 执行）";
      label.style.cssText = "display:block;margin-bottom:8px;font-weight:600;";
      var input = document.createElement("input");
      input.type = "text";
      input.value = api.storage.get(COMMAND_KEY, COMMAND_DEFAULT);
      input.style.cssText = "box-sizing:border-box;width:100%;padding:8px;";
      var argsInput = document.createElement("input");
      argsInput.type = "text";
      argsInput.value = api.storage.get(COMMAND_ARGS_KEY, COMMAND_ARGS_DEFAULT);
      argsInput.placeholder = "可选参数（JSON 数组），例如 [\"-3.12\",\"-m\",\"adofai_layout.cli\"]";
      argsInput.style.cssText = "box-sizing:border-box;width:100%;padding:8px;margin-top:8px;";
      var help = document.createElement("p");
      help.textContent = "默认 adofai-layout。请先在本机安装本项目；此插件不会下载或安装程序。";
      help.style.cssText = "line-height:1.5;color:#555;";
      var save = document.createElement("button");
      save.textContent = "保存命令";
      save.onclick = function () {
        var command = input.value.trim();
        if (!command) return notify("命令不能为空。", "error");
        var commandArgs;
        try {
          commandArgs = JSON.parse(argsInput.value || "[]");
          if (!Array.isArray(commandArgs) || commandArgs.some(function (arg) { return typeof arg !== "string"; })) {
            throw new Error("must be an array of strings");
          }
        } catch (error) {
          return notify("CLI 参数必须是 JSON 字符串数组。", "error");
        }
        api.storage.set(COMMAND_KEY, command);
        api.storage.set(COMMAND_ARGS_KEY, commandArgs);
        notify("本机 CLI 命令已保存。", "success");
      };
      el.appendChild(label);
      el.appendChild(input);
      el.appendChild(argsInput);
      el.appendChild(help);
      el.appendChild(save);
    },
  });

  var unregister = api.ui.registerExporter({
    label: { zh: "导出 ADOFAI Layout AI 谱面…", en: "Export ADOFAI Layout AI chart…" },
    run: async function () {
      try {
        var command = String(api.storage.get(COMMAND_KEY, COMMAND_DEFAULT)).trim();
        var commandArgs = api.storage.get(COMMAND_ARGS_KEY, COMMAND_ARGS_DEFAULT);
        if (!Array.isArray(commandArgs)) commandArgs = [];
        if (!command) {
          api.ui.openPanel(panel.uid);
          return notify("请先在插件设置中填写本机 adofai-layout 命令。", "warning");
        }
        var request = collectRequest(api.project.snapshot());
        var chosen = await api.system.saveFile({
          title: "保存 ADOFAI 谱面",
          defaultPath: (request.song || "bdg-layout") + ".adofai",
          filters: [{ name: "ADOFAI chart", extensions: ["adofai"] }],
        });
        if (chosen.canceled || !chosen.filePath) return;
        var result = await api.callMain("export-chart", {
          command: command,
          commandArgs: commandArgs,
          request: request,
          outputPath: chosen.filePath,
        });
        if (!result || !result.ok) throw new Error((result && result.error) || "导出失败。");
        var shrinkCount = (result.report.pseudo_tiles || []).filter(function (tile) {
          return tile.applied_angle_deg + 1e-8 < tile.requested_angle_deg;
        }).length;
        notify(
          "已导出 " + result.report.tiles + " 格；伪押 " + result.report.pseudo_tiles.length + " 格" +
            (shrinkCount ? "，其中 " + shrinkCount + " 格因间隔拥挤缩小角度" : "") +
            "。这是顺序伪押，不是真正的同时多键判定。",
          "success",
        );
      } catch (error) {
        api.log("export failed", error);
        notify(error && error.message ? error.message : String(error), "error");
      }
    },
  });

  return function dispose() {
    unregister();
    panel.dispose();
  };
});
