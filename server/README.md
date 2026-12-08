# 「别人的人生」服务

一个零依赖的 Node 程序（Node 18 以上）。只存人生码和由规则算出的几项字段，不存玩家输入的文字，没有账号。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/lives` `{code}` | 提交走完的一生。服务器用同一份规则和数据重演，重演不出来就拒收（422）。 |
| GET | `/lives?game=world\|china&born=地区ID&before=时间&limit=6` | 最新的在前；`next` 是下一页的 `before`。 |
| GET | `/lives/:id` | 一段人生的摘要和人生码，客户端拿码在本机重演。 |
| POST | `/lives/:id/flower` | 献花，同一地址对同一段人生只算一次。 |
| GET | `/stats`、`/health` | 统计与存活检查。 |

限流（按地址）：提交每小时 40 次，献花每小时 120 次，读取每分钟 240 次。

## 部署（mgbtc.com）

1. 服务器上放三个文件：`server/index.cjs`、`assets/scripts/Engine.js`、`assets/scripts/Data.js`。
   **`Data.js` 必须和游戏包里的是同一份**：数据不同，指纹（`tag`）就不同，客户端的码全部重演不了。
2. 启动（宝塔的 PM2 管理器或 systemd 都行）：
   ```
   PORT=8787 DATA_DIR=/www/life-data ENGINE=/www/life/Engine.js ORIGINS=* node /www/life/index.cjs
   ```
3. Nginx 反向代理，游戏里的地址是 `https://mgbtc.com/life-api`：
   ```
   location /life-api/ { proxy_pass http://127.0.0.1:8787/; proxy_set_header X-Real-IP $remote_addr; }
   ```
4. 验证：浏览器打开 `https://mgbtc.com/life-api/health`，应返回 `{"ok":true,"tag":"…","lives":0}`。
5. 小游戏后台把 `https://mgbtc.com` 加进 request 合法域名（微信、TapTap 都要）。

数据在 `DATA_DIR/lives-<tag>.jsonl`，一行一条，直接备份这个文件即可。规则或数据升级后会自动写到新文件，旧的保留不动。

## 检查

```
node tools/check-server.cjs
```
