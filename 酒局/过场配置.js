'use strict';
// 自有素材按阶段或梗号分组。路径相对于游戏 HTML，也可填入内嵌 data URL。
// 同组按数组顺序播放。视频会等待结束，可跳过。语音或音效设置 wait 可让自动流程等候。
// 音乐单独循环，后续音乐接替它。重新开局、切换场景或进入后台会停止。
// 键例：plan、take、opponent、reply、chosen、result、win、loss、tie、SG006。
// 每项可设 type、url、volume (0 到 1)、timeout (毫秒) 和 wait (布尔值)。
// 支持 voice、sfx、music、video、cutout。cutout 可用浏览器支持的透明视频。
window.BANQUET_CUES=window.BANQUET_CUES||{};
