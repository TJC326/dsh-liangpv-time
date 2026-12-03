# dsh-liangpv-time

一个 DSH 客户端插件：在 Windows 标题栏右侧显示 22px 胶囊，内容只有「• 梁文峰时间」或「• 梁文谷时间」。

- 工作时段 → **梁文峰时间**，金色 `#ffd60a`
- 其余时间 → **梁文谷时间**，绿色 `#55ff55`

它是纯展示指示器：不弹窗、不轮询、不联网、不读写任何文件。

## 安装

```powershell
dsh plugin --profile desktop add github:TJC326/dsh-liangpv-time
```

或在 DSH 的 **插件 → 添加插件** 里填：

```text
https://github.com/TJC326/dsh-liangpv-time
```

装完点「立即启用」。Desktop 上建议重启一次，让标题栏标记在启动时生效。

## 状态规则

所有判断都使用北京时间（`Asia/Shanghai`），与系统时区无关。

| 条件 | 显示 |
|---|---|
| 工作日、非法定节假日，09:00–12:00 或 14:00–18:00 | `• 梁文峰时间`，`#ffd60a` |
| 其余时间（含 12:00、18:00、周末、法定节假日） | `• 梁文谷时间`，`#55ff55` |

- 上午窗口为 `[09:00, 12:00)`，下午窗口为 `[14:00, 18:00)`；12:00 和 18:00 已经归空闲。
- 周末全天空闲；调休上班的周末也按周末处理，不特殊放行。
- 圆点 4px，随文字颜色着色；胶囊高 22px。
- 状态只会在 `00:00 / 09:00 / 12:00 / 14:00 / 18:00` 改变。插件不轮询：算出下一次变化时刻，用一个 `setTimeout` 到点重算并续约。页面恢复可见或重新获得焦点时补算一次，防止休眠和时钟漂移。

## 定位

固定定位，数值是刻意的，不要改成"看起来更居中"的值：

```css
position: fixed;
top: calc(min(var(--dsh-windows-titlebar-height, 40px), 32px) / 2 - 11px);
right: 141px;
z-index: 1300;
height: 22px;
```

顶部按 **32px 窗口按钮**的视觉基线计算，而不是按 40px 标题栏垂直居中；右侧留 141px 避开 Windows 原生窗口按钮；`pointer-events: none` 让它不拦截标题栏拖拽和按钮点击。

## 节假日数据

法定节假日取自国务院办公厅通知，按放假区间的起止日期编码：

- 2026 年：[国办发明电〔2025〕7号](https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm)
  - 元旦 01-01–01-03，春节 02-15–02-23，清明 04-04–04-06
  - 劳动节 05-01–05-05，端午 06-19–06-21
  - 中秋 09-25–09-27，国庆 10-01–10-07
- 2027 年：[国办发明电〔2026〕10号](https://www.gov.cn/zhengce/content/202611/content_7085101.htm)
  - 元旦 01-01–01-03，春节 02-05–02-13，清明 04-03–04-05
  - 劳动节 05-01–05-05，端午 06-09，中秋 09-15
  - 国庆 10-01–10-07

通知里的调休上班日（例如 2026-02-14、2026-02-28）不在表中：它们是周末，按本插件"周末全天空闲"的规则处理。

年份超出 2026–2027 时仍按"周一至周五、非节假日"运行，但需要补新通知；`src/time.js` 顶部的 `HOLIDAY_RANGES` 是唯一要改的地方。

## 它做了什么

| 项 | 值 |
|---|---|
| 网络请求 | 无 |
| 文件读写 | 无 |
| 定时器 | 一个 `setTimeout`，到点重算后重新预约 |
| DOM | 一个 `<div>` 加一个 `<style>`，卸载时一并移除 |
| 权限 | 无 |

代码约 300 行，`lib/client.js` 是唯一运行产物，可直接阅读。

## 目录结构

```text
dsh-liangpv-time/
├─ package.json          # dsh.client + dsh.bundle + exports["./client"]
├─ cordis.patch.yml      # bundle 补丁：安装即插入 ui-liangpv-time 行
├─ icon.svg              # DSH 插件页图标
├─ assets/icon-180.png   # 目录卡片图标（位图）
├─ locale/{en,zh}.json   # 插件页标题与描述
├─ lib/index.js          # Host 侧空 seat
├─ lib/client.js         # 构建产物（浏览器懒加载模块）
├─ src/time.js           # 纯时间规则
├─ src/client.js         # DOM 胶囊、CSS、setTimeout 调度
├─ scripts/build.mjs     # 把两个 src 拼成 __ModuleLoader__ 格式
└─ test/time.test.mjs    # 边界、节假日、无轮询、定位断言
```

## 构建与测试

```powershell
$node = "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
& $node scripts/build.mjs
& $node test/time.test.mjs
```

改了 `src/time.js` 或 `src/client.js` 后必须重新构建 `lib/client.js`——DSH 不替你编译。

## 许可

MIT。灵感来自中文互联网上流传的时间标签梗，代码与文案为本仓库原创。
