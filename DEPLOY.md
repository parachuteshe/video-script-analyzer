# 部署到 GitHub

## 1. 在 GitHub 上新建仓库

1. 打开 https://github.com/new
2. **Repository name** 填：`video-script-analyzer`（或你喜欢的名字）
3. 选择 **Public**，不要勾选 "Add a README"（本地已有）
4. 点击 **Create repository**

## 2. 关联并推送

在终端执行（把 `YOUR_USERNAME` 换成你的 GitHub 用户名）：

```bash
cd /Users/parashe/Downloads/github/video-script-analyzer

git remote add origin https://github.com/YOUR_USERNAME/video-script-analyzer.git
git push -u origin main
```

如果使用 SSH：

```bash
git remote add origin git@github.com:YOUR_USERNAME/video-script-analyzer.git
git push -u origin main
```

## 3. 在线运行（可选）

本项目是 **Node 服务**，不能直接用 GitHub Pages 托管。若要线上运行，可以：

- **Vercel**：导入该 GitHub 仓库，根目录选 `video-script-analyzer`，Build 命令留空，运行命令填 `npm start`，并设置 Node 版本
- **Railway / Render / Fly.io** 等：连接同一仓库，选择 Node 项目并设置 `npm start` 启动

推送完成后，代码就已在 GitHub 上，可随时克隆或继续开发。
