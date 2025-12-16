import fs from 'fs';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';

// 配置
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TARGET_DIR = path.join(__dirname, 'public', 'tiles'); 

// 使用 GitHub 镜像代理地址 (ghproxy) 解决国内访问问题
// 原始地址: https://raw.githubusercontent.com/FluffyStuff/riichi-mahjong-tiles/master/regular
const BASE_URL = "https://mirror.ghproxy.com/https://raw.githubusercontent.com/FluffyStuff/riichi-mahjong-tiles/master/regular";

// 所有需要下载的牌
const TILES = [
  ...['1m','2m','3m','4m','5m','6m','7m','8m','9m'], // 万
  ...['1p','2p','3p','4p','5p','6p','7p','8p','9p'], // 筒
  ...['1s','2s','3s','4s','5s','6s','7s','8s','9s'], // 索
  ...['1z','2z','3z','4z','5z','6z','7z']             // 字
];

// 创建文件夹
if (!fs.existsSync(TARGET_DIR)){
    fs.mkdirSync(TARGET_DIR, { recursive: true });
    console.log(`[文件夹创建] ${TARGET_DIR}`);
}

// 下载函数
const downloadFile = (fileName) => {
  const url = `${BASE_URL}/${fileName}.svg`;
  const filePath = path.join(TARGET_DIR, `${fileName}.svg`);
  const file = fs.createWriteStream(filePath);

  https.get(url, (response) => {
    // 处理重定向 (301, 302)
    if (response.statusCode === 301 || response.statusCode === 302) {
      const newUrl = response.headers.location;
      // 简单递归下载
      https.get(newUrl, (res) => {
          if (res.statusCode !== 200) {
              console.error(`[下载失败] ${fileName}: 重定向后状态码 ${res.statusCode}`);
              return;
          }
          res.pipe(file);
          file.on('finish', () => {
              file.close();
              console.log(`[下载成功] ${fileName}.svg`);
          });
      });
      return;
    }

    if (response.statusCode !== 200) {
      console.error(`[下载失败] ${fileName}: 状态码 ${response.statusCode} (URL: ${url})`);
      file.close();
      fs.unlink(filePath, () => {}); // 删除空文件
      return;
    }

    response.pipe(file);
    file.on('finish', () => {
      file.close();
      console.log(`[下载成功] ${fileName}.svg`);
    });
  }).on('error', (err) => {
    fs.unlink(filePath, () => {});
    console.error(`[错误] ${fileName}: ${err.message}`);
  });
};

console.log(`开始从镜像源下载麻将图片 (${TILES.length} 张)...`);
console.log(`源地址: ${BASE_URL}`);

// 稍微加一点延时，防止并发请求太多被服务器拒绝
TILES.forEach((tile, index) => {
    setTimeout(() => {
        downloadFile(tile);
    }, index * 100); // 每100毫秒下载一张
});