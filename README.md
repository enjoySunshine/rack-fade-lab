# rack-fade-lab

三格 RGB 色条一起推进的五档色架实验。题面中的左、中、右三格各有五个档位，所有读数都由仓库内的 d3-interpolate 复现：

- `rack.html` / `index.html`：离线静态舞台，包含 3 × 5 共 15 块必须保留的色条、同步播放/滑杆、通道账目、三格合计、直线串色与 `interpolateRgbBasis` 弯线对照。
- `test/rack-fade-test.js`：逐项核对五档 RGB、四段差值与舍入模式、三格通道合计、一半处关系、两条对照路径，以及页面中的全部关键读数和标记。

## 运行测试

```sh
npm install
npm test
```

`vitest` 配置会把 `d3-interpolate` 别名到 `src/index.js`，因此新测试直接校验仓库源码。

## 打开页面

直接用浏览器打开 `rack.html`（或内容相同的 `index.html`），也可以启动静态服务器：

```sh
python3 -m http.server 8123
```

然后访问 <http://127.0.0.1:8123/rack.html>。
