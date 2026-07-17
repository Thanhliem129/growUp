// Đóng gói bản phát hành itch.io: dist/ tự chứa + dist/game.zip (index.html ở GỐC zip)
// Chạy: npm run build
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const dist = path.join(root, 'dist');
const stage = path.join(dist, 'web');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

fs.copyFileSync(path.join(root, 'index.html'), path.join(stage, 'index.html'));
fs.cpSync(path.join(root, 'src', 'core'), path.join(stage, 'src', 'core'), { recursive: true });
fs.cpSync(path.join(root, 'src', 'game'), path.join(stage, 'src', 'game'), { recursive: true });

// nén: nội dung stage nằm ở GỐC file zip (yêu cầu của itch.io).
// Dùng bsdtar (có sẵn Windows 10+) thay Compress-Archive để entry dùng "/"
// chuẩn zip — tránh lỗi giải nén trên server Linux của itch.io.
const zipPath = path.join(dist, 'game.zip');
execSync(`tar -a -cf "${zipPath}" -C "${stage}" index.html src`, { stdio: 'inherit' });

const size = (fs.statSync(zipPath).size / 1024).toFixed(1);
console.log(`OK: dist/game.zip (${size} KB) — upload file này lên itch.io (kind: HTML)`);
