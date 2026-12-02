# WebMCP Contract Check

[English](README.md) · 简体中文

给网页暴露的 WebMCP 工具加一道 CI 回归检查。适合维护商品搜索、表单、后台查询等网页工具的前端和测试团队。保存一份已验证的工具定义作为基线。以后某个工具被删除、输入或输出结构变化，或实际调用返回了错误类型，CI 可以直接指出对应的工具和字段。

## 两分钟跑通

下载或克隆本仓库。在仓库目录打开终端，使用 Node.js 22.11 或更新版本。示例使用已保存的 JSON，无需安装 npm 依赖、启动浏览器或注册 AI 服务。在 Windows PowerShell 中也可以把 `npm` 写成 `npm.cmd`。

```powershell
npm test
npm run --silent check -- verify fixtures/baseline.json fixtures/passing.json
npm run --silent check -- verify fixtures/baseline.json fixtures/regression.json
```

第二条命令正常通过，退出码为 `0`。第三条故意把第一个商品的 `available` 从布尔值 `true` 改为字符串 `"yes"`，命令应以退出码 `1` 结束。报告会说明 `list_catalog_items` 在 `$/cases/0/output/items/0/available` 应返回布尔值。

## 接入你的网站

1. 把当前工具的 `name`、`inputSchema` 和 `outputSchema` 保存在版本库的基线文件中。可参考 [示例基线](fixtures/baseline.json)。
2. 用网站自己的浏览器测试记录当前工具清单 `tools` 和实际调用 `cases`。每条调用包含 `tool`、`input` 和 `output`。仓库里的 `capture` 命令用于复现内置演示。
3. 在 CI 里比较基线与本次捕获，并在审查报告后更新有意改变的基线。

```powershell
npm run --silent check -- gate path/to/baseline.json path/to/capture.json
```

| 命令 | 检查什么 |
| --- | --- |
| `gate` | 工具及 Schema 是否变化、实际调用是否符合约定、仍在注册的每个基线工具是否至少有一条调用 |
| `diff` | 工具移除以及输入和输出 Schema 变化 |
| `verify` | 依据基线校验已记录调用的输入和输出 |

报告输出为 JSON。退出码 `0` 表示检查通过，`1` 表示发现变化、缺少调用覆盖或返回值违反约定，`2` 表示本次检查无法运行，例如输入 JSON 无法解析或 Schema 用到了当前版本不支持的关键字。Schema 的兼容性变化也可能被报告，需结合调用方确认。

## 原生浏览器兼容性

2026 年 12 月 1 日，第 4 次原生浏览器工作流通过。Windows 与 Ubuntu 分别实测了 Chrome for Testing `159.0.8154.33` 和 `160.0.8194.0`。四组都完成了工具发现、实际调用和原生输出 Schema 检查，并检出了故意修改的 `available` 字段。[查看工作流 #4](https://github.com/Presche/webmcp-contract-check/actions/runs/46611095519)

Chrome 在 11 月 26 日的文档中介绍了 Chrome 159 开始支持声明 `outputSchema`。旧版 Edge 158 的已保存记录能复现工具调用检查，工具注册信息仍缺少原生 `outputSchema`。要在自己的浏览器复现，请按英文文档的环境和命令运行。[Chrome API 变更](https://developer.chrome.com/docs/ai/webmcp/updates?hl=zh-cn) · [原生浏览器演示](README.md#capture-the-native-browser-demo)

当前支持常用 JSON Schema 子集，包括布尔 Schema、单一 `type`、`properties`、`required`、布尔 `additionalProperties`、`items`、`enum` 和 `const`。引用、组合和 `format` 等关键字会报不支持。[详细规则](README.md#supported-schemas)
