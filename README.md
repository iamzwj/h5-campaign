# 公司服务能力 H5 SDK 化嵌入 · MVP 测试工程

零依赖、开箱即用的轻量 **H5 活动页 + SDK 封装 + 外部宿主模拟页** 演示工程，仅使用模拟数据，方便在等待公司蝶发服务器及内部接口期间先行验证嵌入流程与演示效果。

## 目录结构

```text
wanwu-h5-sdk/
├── index.html                    # 入口导航页
├── sdk/
│   └── wanwu-h5-sdk.js           # 轻量 SDK（3行挂载 / iframe隔离 / 换肤 / 免登 / postMessage事件）
├── h5/
│   ├── index.html                # 移动端 H5 活动页（签到 / 大转盘 / 预约 / 我的权益）
│   ├── style.css
│   ├── app.js
│   └── config/activities.js      # JSON 活动配置（S01 便民服务日 / S02 云朵福利日）
├── demo-host/
│   └── index.html                # 外部宿主模拟页 + 实时 JSBridge 事件日志
├── .github/workflows/deploy.yml  # push 到 main 自动部署到腾讯云
├── nginx.conf.example            # Nginx + HTTPS + CORS 配置参考
└── .env.example                  # 后续迁移蝶发服务器时的环境变量说明
```

## 本地快速运行

```bash
python3 -m http.server 8080
```

打开浏览器访问：
- 入口页：`http://localhost:8080/`
- 外部宿主模拟页：`http://localhost:8080/demo-host/index.html`

## 自动部署到腾讯云（GitHub Actions）

在你的 GitHub 私有仓库 → **Settings → Secrets and variables → Actions** 中添加：

| Secret 名称 | 说明 |
| --- | --- |
| `TC_HOST` | 腾讯云服务器公网 IP |
| `TC_USER` | SSH 用户名（如 `ubuntu` 或 `root`） |
| `TC_SSH_KEY` | 部署用的 SSH 私钥（勿提交到代码库） |
| `TC_PORT` | SSH 端口（默认 `22`，可选） |
| `TC_DEPLOY_PATH` | 服务器静态目录（如 `/var/www/wanwu-h5-sdk`） |

然后把代码 `push` 到 `main` 分支即可自动校验 JS 语法并同步到腾讯云。

## 后续迁回公司蝶发服务器

1. 保持 `sdk/`、`h5/` 目录直接部署到蝶发 Nginx（无需改宿主接入方式，只需换 SDK 域名）。
2. 在 `h5/app.js` 中把模拟的登录/签到/抽奖/预约函数替换为公司真实 BFF 接口（OneID/CRM 撞库、云朵发放、券系统、埋点上报）。
3. 如需接入微信公众号或小程序 `web-view`，按要求在服务器根目录放入域名校验文件并配置 HTTPS。
