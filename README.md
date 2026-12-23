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

## 自动部署到腾讯云（GitHub Actions，对齐 D-gen 规范）

部署目标复用腾讯云服务器 `49.235.121.231`（用户 `ubuntu`），静态目录独立放在 `/var/www/h5.17design.fun`（不干扰 `17design.fun` / `app.17design.fun`）。

在 GitHub 仓库 → **Settings → Secrets and variables → Actions** 中添加：

| Secret 名称 | 说明 |
| --- | --- |
| `SERVER_SSH_PRIVATE_KEY` | 与 D-gen 相同的腾讯云 SSH 部署私钥 |

然后把代码 `push` 到 `main` 分支即可自动校验 JS 语法、原子替换 `/var/www/h5.17design.fun` 并重载 Nginx。

首次上线时请在域名解析处添加：
- A 记录：`h5.17design.fun` → `49.235.121.231`
- 服务器上执行一次 HTTPS 证书签发（如 `sudo certbot --nginx -d h5.17design.fun`），之后后续部署不会覆盖你的 TLS 配置。

## 后续迁回公司蝶发服务器

1. 保持 `sdk/`、`h5/` 目录直接部署到蝶发 Nginx（无需改宿主接入方式，只需换 SDK 域名）。
2. 在 `h5/app.js` 中把模拟的登录/签到/抽奖/预约函数替换为公司真实 BFF 接口（OneID/CRM 撞库、云朵发放、券系统、埋点上报）。
3. 如需接入微信公众号或小程序 `web-view`，按要求在服务器根目录放入域名校验文件并配置 HTTPS。
