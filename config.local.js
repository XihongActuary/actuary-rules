// 本地 AI 配置（含 API Key，仅本机使用，部署脚本会剔除本文件，绝不上线）
// DeepSeek 实测通过：模型 deepseek-chat（DeepSeek 主力档，回答质量优先于速度）
window.QA_CONFIG = {
  baseUrl: "https://api.deepseek.com/v1/chat/completions",
  key: "sk-b2ebdea881ea4f1eb33a47141ed49e4c",
  model: "deepseek-chat"
};
